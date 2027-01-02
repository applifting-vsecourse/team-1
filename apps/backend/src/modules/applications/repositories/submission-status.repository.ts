import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { SubmissionRecord } from "@/modules/applications/domain/submission-status"
import {
  FIXED_PAYMENT_DATE_SELECT,
  LATEST_CONFIRMATION_SELECT,
  PAYMENT_PERIOD_SELECT,
  toPaymentPeriod,
} from "@/modules/applications/repositories/payment-period.select"
import { Injectable } from "@nestjs/common"

/**
 * One snapshot: the payment period and the confirmation it applies to are read by separate
 * queries, so a period read before a change would misdate a confirmation read after it.
 */
const SNAPSHOT = { isolationLevel: "RepeatableRead" } as const

/** Reads the applications of one submission for the confirmation page (US-25). */
@Injectable()
export class SubmissionStatusRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The whole submission an application belongs to: the applications one form
   * submit stored — same event, e-mail and consent moment — in form order.
   * `null` for an unknown token; the token is the only credential.
   */
  async findByAccessToken(accessToken: string): Promise<SubmissionRecord | null> {
    return this.prisma.$transaction((tx) => this.read(tx, accessToken), SNAPSHOT)
  }

  private async read(
    tx: Prisma.TransactionClient,
    accessToken: string,
  ): Promise<SubmissionRecord | null> {
    const first = await tx.application.findUnique({
      where: { accessToken },
      select: {
        eventId: true,
        email: true,
        consentAt: true,
        event: { select: { name: true, paymentsEnabled: true, ...PAYMENT_PERIOD_SELECT } },
        organization: { select: { bankAccount: true } },
        user: { select: { mustSetPassword: true } },
      },
    })
    if (!first) return null

    const rows = await tx.application.findMany({
      where: { eventId: first.eventId, email: first.email, consentAt: first.consentAt },
      include: {
        terms: {
          include: {
            term: { include: { paymentDateChanges: FIXED_PAYMENT_DATE_SELECT.paymentDateChanges } },
            statusChanges: LATEST_CONFIRMATION_SELECT,
            payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
          },
        },
      },
      orderBy: { number: "asc" },
    })

    return {
      eventName: first.event.name,
      paymentPeriod: toPaymentPeriod(first.event),
      bankAccount: first.event.paymentsEnabled ? first.organization.bankAccount : null,
      email: first.email,
      mustSetPassword: first.user?.mustSetPassword ?? false,
      applications: rows.map((row) => ({
        id: row.id,
        number: row.number,
        firstName: row.firstName,
        lastName: row.lastName,
        terms: row.terms.map(
          ({
            term,
            status,
            priceCzk,
            payments,
            statusChanges,
            evaluatedAt,
            paymentPeriodStartedAt,
          }) => ({
            termId: term.id,
            termNumber: term.number,
            name: term.name,
            startsOn: term.startsOn,
            endsOn: term.endsOn,
            status,
            priceCzk,
            payments,
            // A term confirmed without a recorded change (older data) counts from its evaluation.
            confirmedAt: statusChanges[0]?.createdAt ?? evaluatedAt,
            paymentPeriodStartedAt,
            fixedPaymentDate: term,
          }),
        ),
      })),
    }
  }
}
