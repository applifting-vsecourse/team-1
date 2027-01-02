import { EmailOutdatedError } from "@/core/email/queue/email-outdated.error"
import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { matchesApprovedTermChange } from "@/modules/applications/domain/change-request"
import { computeOverviewPaymentDeadline } from "@/modules/applications/domain/payment-deadline"
import {
  computePayableAmount,
  computeTermOwed,
  termHasDebt,
} from "@/modules/applications/domain/pricing"
import {
  FIXED_PAYMENT_DATE_SELECT,
  LATEST_CONFIRMATION_SELECT,
  PAYMENT_PERIOD_SELECT,
  toPaymentPeriod,
} from "@/modules/applications/repositories/payment-period.select"
import { QueuedEmail } from "@/modules/participants/domain/queued-email"
import { SubmittedApplication } from "@/modules/participants/domain/submission-confirmation"
import { Injectable } from "@nestjs/common"

type OverdueBasis = Extract<QueuedEmail, { template: "PAYMENT_OVERDUE" }>["basis"]

/** Whether what a queued e-mail announces still holds when its turn comes (#737). */
@Injectable()
export class QueuedEmailRepository {
  constructor(private readonly prisma: PrismaService) {}

  async isOutdated(email: QueuedEmail): Promise<boolean> {
    switch (email.template) {
      case "APPLICATION_CHANGE": {
        const { basis } = email
        return basis && !("applicationId" in basis)
          ? this.isStatusChangeOutdated(basis.statusChangeId)
          : this.isTermSelectionOutdated(email.data.application, basis)
      }
      case "PAYMENT_RECEIVED":
        return this.isPaymentOutdated(email.basis.receiptId, email.basis.settledTermIds)
      case "PAYMENT_OVERDUE":
        return this.isReminderOutdated(email.basis)
      case "DOCUMENT_RETURNED":
        return this.isReturnOutdated(email.basis)
      // A cancelled term stays cancelled; the others announce something that stays true.
      case "TERM_CANCELLED":
      case "SUBMISSION_CONFIRMATION":
      case "CHANGE_REQUEST_STATUS":
      case "PAYMENT_CORRECTION":
        return false
    }
  }

  /** The document is still the one the organizer returned: nobody replaced, deleted or accepted it since. */
  private async isReturnOutdated(
    basis: Extract<QueuedEmail, { template: "DOCUMENT_RETURNED" }>["basis"],
  ): Promise<boolean> {
    const row = await this.prisma.applicationDocument.findUnique({
      where: {
        applicationId_eventDocumentId: {
          applicationId: basis.applicationId,
          eventDocumentId: basis.eventDocumentId,
        },
      },
      select: { status: true, decidedAt: true },
    })
    return row?.status !== "RETURNED" || row.decidedAt?.toISOString() !== basis.decidedAt
  }

  /**
   * Whether the reminder still holds: the organizer did not switch it off (for the application,
   * the Payments module or, for an automatic one, the automation) and a named term still owes.
   * Only the rows of the job's own application are read.
   */
  private async isReminderOutdated(basis: OverdueBasis): Promise<boolean> {
    const terms = await this.prisma.applicationTerm.findMany({
      where: {
        id: { in: basis.termIds },
        applicationId: basis.applicationId,
        organizationId: basis.organizationId,
      },
      include: {
        payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
        term: { select: { startsOn: true, ...FIXED_PAYMENT_DATE_SELECT } },
        statusChanges: LATEST_CONFIRMATION_SELECT,
        application: {
          select: {
            paymentReminderDisabledAt: true,
            event: {
              select: {
                paymentsEnabled: true,
                automaticPaymentReminder: true,
                ...PAYMENT_PERIOD_SELECT,
              },
            },
          },
        },
      },
    })
    const application = terms[0]?.application
    if (!application || terms.length < basis.termIds.length) return true
    const { event } = application
    if (
      application.paymentReminderDisabledAt !== null ||
      !event.paymentsEnabled ||
      (basis.isAutomatic && !event.automaticPaymentReminder)
    )
      return true
    const now = Date.now()
    // Still due: confirmed, in debt and past its deadline, which a restarted period may move.
    return !terms.some(
      (term) =>
        termHasDebt(term, term.payments) &&
        computeOverviewPaymentDeadline({
          confirmedAt: term.statusChanges[0]?.createdAt ?? term.evaluatedAt,
          paymentPeriodStartedAt: term.paymentPeriodStartedAt,
          startsOn: term.term.startsOn,
          fixedPaymentDate: term.term,
          paymentPeriod: toPaymentPeriod(event),
        }).getTime() <= now,
    )
  }

  /**
   * The reminder as it stands now: a term paid meanwhile drops out and the others carry their
   * current balance, so the message never states an amount that is no longer owed.
   */
  async withCurrentDebt(email: QueuedEmail): Promise<QueuedEmail> {
    if (email.template !== "PAYMENT_OVERDUE") return email
    const { basis, data } = email
    const confirmed = await this.prisma.applicationTerm.findMany({
      where: {
        applicationId: basis.applicationId,
        organizationId: basis.organizationId,
        status: "CONFIRMED",
      },
      include: { payments: { where: { cancelledAt: null }, select: { amountCzk: true } } },
    })
    const owed = new Map(confirmed.map((term) => [term.id, computeTermOwed(term, term.payments)]))
    const kept = basis.termIds
      .map((id, index) => ({ id, debt: data.terms[index], owed: owed.get(id) ?? 0 }))
      .filter((item) => item.debt && item.owed > 0)
    const [first, ...rest] = kept
    // Read together with the amounts: the last debt paid meanwhile stops the message here.
    if (!first) throw new EmailOutdatedError()
    const named = new Set(kept.map((item) => item.id))
    const isWholeDebt = [...owed].every(([id, amount]) => amount <= 0 || named.has(id))
    const terms = [first, ...rest].map((item) => ({ ...item.debt!, amountCzk: item.owed }))
    return {
      ...email,
      data: {
        ...data,
        amountDueCzk: computePayableAmount(terms.map((term) => term.amountCzk)),
        applicationSymbol: isWholeDebt ? data.applicationSymbol : undefined,
        terms: [terms[0]!, ...terms.slice(1)],
      },
      basis: { ...basis, termIds: kept.map((item) => item.id) },
    }
  }

  /**
   * Records when the reminder really went out. `delivered` are the terms the sent message names;
   * the others this job reserved were left out (paid meanwhile) and get their reservation back.
   */
  async markReminderDelivered(
    email: QueuedEmail,
    sentAt: Date,
    delivered: string[],
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (email.template !== "PAYMENT_OVERDUE") return
    const { basis } = email
    const reservation = {
      applicationId: basis.applicationId,
      organizationId: basis.organizationId,
      // Only the reservation this very job made.
      paymentReminderSentAt: new Date(basis.claimedAt),
    }
    await tx.applicationTerm.updateMany({
      where: { ...reservation, id: { in: delivered } },
      data: { paymentReminderDeliveredAt: sentAt },
    })
    await tx.applicationTerm.updateMany({
      where: { ...reservation, id: { in: basis.termIds.filter((id) => !delivered.includes(id)) } },
      data: {
        paymentReminderSentAt: null,
        paymentReminderSentById: null,
        paymentReminderDeliveredAt: null,
      },
    })
  }

  /** Gives back the reservation of a reminder that was dropped without being sent. */
  async releaseReminder(email: QueuedEmail, tx: Transaction): Promise<void> {
    if (email.template !== "PAYMENT_OVERDUE") return
    const { basis } = email
    await prismaTransaction(tx).applicationTerm.updateMany({
      where: {
        id: { in: basis.termIds },
        applicationId: basis.applicationId,
        organizationId: basis.organizationId,
        // Only the reservation this very job made.
        paymentReminderSentAt: new Date(basis.claimedAt),
      },
      data: {
        paymentReminderSentAt: null,
        paymentReminderSentById: null,
        paymentReminderDeliveredAt: null,
      },
    })
  }

  /** The application left the announced status in the term, or got there again by a newer change. */
  private async isStatusChangeOutdated(statusChangeId: string): Promise<boolean> {
    const change = await this.prisma.applicationTermStatusChange.findUnique({
      where: { id: statusChangeId },
      include: { applicationTerm: { select: { status: true } } },
    })
    if (!change || change.applicationTerm.status !== change.toStatus) return true
    const newer = await this.prisma.applicationTermStatusChange.count({
      where: {
        applicationTermId: change.applicationTermId,
        createdAt: { gt: change.createdAt },
      },
    })
    return newer > 0
  }

  private async isTermSelectionOutdated(
    application: SubmittedApplication,
    basis?: { applicationId: string; organizationId: string },
  ): Promise<boolean> {
    const scope =
      basis ??
      (await this.prisma.application.findUnique({
        where: { accessToken: application.accessToken },
        select: { id: true, organizationId: true },
      }))
    if (!scope) return true
    const terms = await this.prisma.applicationTerm.findMany({
      where: {
        applicationId: "applicationId" in scope ? scope.applicationId : scope.id,
        organizationId: scope.organizationId,
      },
      select: { status: true, term: { select: { number: true } } },
    })
    return !matchesApprovedTermChange(
      application.terms,
      terms.map(({ status, term }) => ({ status, termNumber: term.number })),
    )
  }

  /** The payment was cancelled, or a term it settled is no longer confirmed and paid. */
  private async isPaymentOutdated(receiptId: string, settledTermIds: string[]): Promise<boolean> {
    const active = await this.prisma.payment.count({ where: { receiptId, cancelledAt: null } })
    if (active === 0) return true
    const terms = await this.prisma.applicationTerm.findMany({
      where: { id: { in: settledTermIds } },
      include: { payments: { where: { cancelledAt: null }, select: { amountCzk: true } } },
    })
    // An archived term is a finished and paid one.
    return (
      terms.length < settledTermIds.length ||
      terms.some(
        (term) =>
          term.status !== "ARCHIVED" &&
          (term.status !== "CONFIRMED" || computeTermOwed(term, term.payments) > 0),
      )
    )
  }
}
