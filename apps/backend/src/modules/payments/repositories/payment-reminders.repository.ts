import { createHash } from "node:crypto"
import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { lockEventOfApplication } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import {
  FIXED_PAYMENT_DATE_SELECT,
  LATEST_CONFIRMATION_SELECT,
  PAYMENT_PERIOD_SELECT,
  toPaymentPeriod,
} from "@/modules/applications/repositories/payment-period.select"
import { queuedEmailJob } from "@/modules/participants/domain/queued-email"
import {
  isDueForAutomaticReminder,
  isSendableByHand,
  owedCzk,
  paymentOverdueMessage,
  ReminderTerm,
} from "@/modules/payments/domain/payment-reminder-message"
import { PaymentsRepository } from "@/modules/payments/repositories/payments.repository"
import { Injectable } from "@nestjs/common"

type Client = Prisma.TransactionClient | PrismaService

/** Who sent the reminders: an organizer by hand, or the scheduler (`null`). */
export type ReminderSender = { userId: string } | null

const SELECT = {
  id: true,
  priceCzk: true,
  status: true,
  evaluatedAt: true,
  paymentPeriodStartedAt: true,
  paymentReminderSentAt: true,
  application: {
    select: {
      id: true,
      organizationId: true,
      eventId: true,
      number: true,
      firstName: true,
      lastName: true,
      paymentReminderDisabledAt: true,
      event: { select: { ...PAYMENT_PERIOD_SELECT, paymentsEnabled: true } },
    },
  },
  term: {
    select: {
      number: true,
      name: true,
      startsOn: true,
      endsOn: true,
      ...FIXED_PAYMENT_DATE_SELECT,
    },
  },
  payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
  statusChanges: LATEST_CONFIRMATION_SELECT,
} satisfies Prisma.ApplicationTermSelect

type Row = Prisma.ApplicationTermGetPayload<{ select: typeof SELECT }>

function toReminderTerm(row: Row): ReminderTerm {
  return {
    applicationTermId: row.id,
    applicationId: row.application.id,
    organizationId: row.application.organizationId,
    eventId: row.application.eventId,
    applicationNumber: row.application.number,
    termNumber: row.term.number,
    firstName: row.application.firstName,
    lastName: row.application.lastName,
    termName: row.term.name,
    startsOn: row.term.startsOn,
    endsOn: row.term.endsOn,
    status: row.status,
    priceCzk: row.priceCzk,
    evaluatedAt: row.evaluatedAt,
    confirmedAt: row.statusChanges[0]?.createdAt ?? null,
    paymentPeriodStartedAt: row.paymentPeriodStartedAt,
    fixedPaymentDate: row.term,
    paymentReminderSentAt: row.paymentReminderSentAt,
    reminderDisabled: row.application.paymentReminderDisabledAt !== null,
    paymentsModuleEnabled: row.application.event.paymentsEnabled,
    paymentPeriod: toPaymentPeriod(row.application.event),
    payments: row.payments,
  }
}

@Injectable()
export class PaymentRemindersRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsRepository,
    private readonly emailJobs: PrismaEmailJobRepository,
  ) {}

  private async terms(client: Client, where: Prisma.ApplicationTermWhereInput) {
    const rows = await client.applicationTerm.findMany({
      where,
      select: SELECT,
      orderBy: [{ application: { number: "asc" } }, { term: { startsOn: "asc" } }],
    })
    return rows.map(toReminderTerm)
  }

  /** The requested terms of the event, whatever their state; fewer rows means a foreign id. */
  findRequested(eventId: string, organizationId: string, termIds: string[]) {
    return this.terms(this.prisma, {
      id: { in: termIds },
      organizationId,
      application: { eventId },
    })
  }

  /** Confirmed terms of an event whose reminder has not gone out; the caller applies the rule. */
  findUnsent(eventId: string, organizationId: string) {
    return this.terms(this.prisma, {
      organizationId,
      status: "CONFIRMED",
      paymentReminderSentAt: null,
      application: { eventId, paymentReminderDisabledAt: null },
    })
  }

  /** Same, over every event that has the automatic send and the Payments module on. */
  findUnsentOfAutomaticEvents() {
    return this.terms(this.prisma, {
      status: "CONFIRMED",
      paymentReminderSentAt: null,
      application: {
        paymentReminderDisabledAt: null,
        event: { automaticPaymentReminder: true, paymentsEnabled: true },
      },
    })
  }

  /**
   * Claims the terms of one application and queues their one e-mail, in one transaction under the
   * application lock: a manual and an automatic send racing for the same term cannot both win,
   * because the loser reads `paymentReminderSentAt` set. Returns the terms that were claimed.
   */
  async queue(
    input: {
      applicationId: string
      organizationId: string
      termIds: string[]
      now: Date
      /** Terms that must still be unsent under the lock; the rest may be repeated by hand. */
      unsentIds?: string[]
      /** False for the batch sent on switching the automation on: the organizer confirmed it. */
      dependsOnAutomation?: boolean
    },
    sender: ReminderSender,
  ): Promise<ReminderTerm[]> {
    const { applicationId, organizationId, termIds, now, unsentIds = [] } = input
    const dependsOnAutomation = input.dependsOnAutomation ?? sender === null
    return this.prisma.$transaction(async (tx) => {
      await lockEventOfApplication(tx, applicationId)
      await tx.$queryRaw`SELECT id FROM application WHERE id = ${applicationId} AND "organizationId" = ${organizationId} FOR UPDATE`
      const current = await this.terms(tx, {
        id: { in: termIds },
        applicationId,
        organizationId,
      })
      // Judged again under the lock; the scheduler also leaves terms that already started.
      const eligible = current.filter((term) =>
        sender === null
          ? isDueForAutomaticReminder(term, now)
          : isSendableByHand(term, now) &&
            (term.paymentReminderSentAt === null || !unsentIds.includes(term.applicationTermId)),
      )
      const [firstEligible, ...otherEligible] = eligible
      if (!firstEligible) return []
      await tx.applicationTerm.updateMany({
        where: { id: { in: eligible.map((term) => term.applicationTermId) } },
        data: {
          paymentReminderSentAt: now,
          paymentReminderSentById: sender?.userId ?? null,
          paymentReminderDeliveredAt: null,
        },
      })
      const context = await this.payments.findEmailContext(applicationId, organizationId, tx)
      if (!context) return []
      const ids = eligible.map((term) => term.applicationTermId)
      const hash = createHash("sha256")
        .update(`${applicationId}:${[...ids].sort().join(",")}:${now.getTime()}`)
        .digest("hex")
      const allTerms = await this.terms(tx, { applicationId, organizationId, status: "CONFIRMED" })
      const isWholeDebt = allTerms
        .filter((term) => owedCzk(term) > 0)
        .every((term) => ids.includes(term.applicationTermId))
      await this.emailJobs.enqueue(tx, [
        queuedEmailJob(
          { organizationId, eventId: eligible[0]!.eventId, applicationId },
          `payment-overdue:${hash}`,
          {
            template: "PAYMENT_OVERDUE",
            data: paymentOverdueMessage(context, [firstEligible, ...otherEligible], isWholeDebt),
            basis: {
              termIds: ids,
              applicationId,
              organizationId,
              claimedAt: now.toISOString(),
              isAutomatic: dependsOnAutomation,
            },
          },
        ),
      ])
      return eligible
    })
  }

  async setAutomatic(eventId: string, organizationId: string, isEnabled: boolean) {
    await this.prisma.event.updateMany({
      where: { id: eventId, organizationId },
      data: { automaticPaymentReminder: isEnabled },
    })
  }

  async isAutomatic(eventId: string, organizationId: string): Promise<boolean> {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, organizationId },
      select: { automaticPaymentReminder: true },
    })
    return event?.automaticPaymentReminder ?? false
  }

  async setApplicationDisabled(
    applicationId: string,
    organizationId: string,
    disabledById: string | null,
    now: Date,
  ) {
    await this.prisma.application.updateMany({
      where: { id: applicationId, organizationId },
      data:
        disabledById === null
          ? { paymentReminderDisabledAt: null, paymentReminderDisabledById: null }
          : { paymentReminderDisabledAt: now, paymentReminderDisabledById: disabledById },
    })
  }
}
