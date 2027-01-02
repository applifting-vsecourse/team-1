import { PrismaService } from "@/core/prisma/prisma.service"
import type { PaymentPeriod } from "@/modules/applications/domain/payment-deadline"
import {
  FIXED_PAYMENT_DATE_SELECT,
  LATEST_CONFIRMATION_SELECT,
  PAYMENT_PERIOD_SELECT,
  toPaymentPeriod,
} from "@/modules/applications/repositories/payment-period.select"
import {
  OutstandingOverpaymentTerm,
  PaymentOverviewTerm,
} from "@/modules/overview/domain/payment-overview"
import { PENDING_REMINDER_SELECT } from "@/modules/payments/repositories/pending-reminder.select"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class PaymentOverviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findOverpaymentCandidates(
    eventId: string,
    organizationId: string,
  ): Promise<OutstandingOverpaymentTerm[]> {
    const rows = await this.prisma.applicationTerm.findMany({
      where: {
        organizationId,
        application: { eventId, organizationId },
        payments: { some: { cancelledAt: null, amountCzk: { gt: 0 } } },
      },
      select: {
        application: { select: { id: true, number: true, firstName: true, lastName: true } },
        term: { select: { id: true, number: true, name: true, startsOn: true, endsOn: true } },
        status: true,
        priceCzk: true,
        payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
        cancellationFee: { select: { amount: true } },
      },
      orderBy: [{ term: { startsOn: "asc" } }, { application: { number: "asc" } }],
    })
    return rows.map(({ application, term, status, priceCzk, payments, cancellationFee }) => ({
      applicationId: application.id,
      applicationNumber: application.number,
      firstName: application.firstName,
      lastName: application.lastName,
      termId: term.id,
      termNumber: term.number,
      termName: term.name,
      startsOn: term.startsOn,
      endsOn: term.endsOn,
      status,
      priceCzk,
      payments,
      retainedCzk: cancellationFee?.amount ?? 0,
    }))
  }

  async find(
    eventId: string,
    organizationId: string,
  ): Promise<{
    paymentPeriod: PaymentPeriod
    terms: PaymentOverviewTerm[]
    lastStatementUploadedAt: Date | null
    nextReminderAttemptAt: Date | null
  }> {
    // One snapshot: a period read before a change would misdate a confirmation read after it.
    const [event, rows] = await this.prisma.$transaction(
      [
        this.prisma.event.findFirst({
          where: { id: eventId, organizationId },
          select: {
            ...PAYMENT_PERIOD_SELECT,
            lastStatementUploadedAt: true,
            emailJobs: PENDING_REMINDER_SELECT,
          },
        }),
        this.prisma.applicationTerm.findMany({
          where: { organizationId, status: "CONFIRMED", application: { eventId } },
          select: {
            id: true,
            application: {
              select: {
                id: true,
                number: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                paymentReminderDisabledAt: true,
              },
            },
            term: {
              select: {
                id: true,
                number: true,
                name: true,
                startsOn: true,
                endsOn: true,
                ...FIXED_PAYMENT_DATE_SELECT,
              },
            },
            priceCzk: true,
            evaluatedAt: true,
            paymentPeriodStartedAt: true,
            paymentReminderSentAt: true,
            paymentReminderDeliveredAt: true,
            payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
            statusChanges: LATEST_CONFIRMATION_SELECT,
          },
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    )
    if (!event) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return {
      nextReminderAttemptAt: event.emailJobs[0]?.nextAttemptAt ?? null,
      paymentPeriod: toPaymentPeriod(event),
      lastStatementUploadedAt: event.lastStatementUploadedAt,
      terms: rows.map((row) => ({
        applicationTermId: row.id,
        applicationId: row.application.id,
        applicationNumber: row.application.number,
        termNumber: row.term.number,
        firstName: row.application.firstName,
        lastName: row.application.lastName,
        email: row.application.email,
        phone: row.application.phone,
        termId: row.term.id,
        termName: row.term.name,
        startsOn: row.term.startsOn,
        endsOn: row.term.endsOn,
        priceCzk: row.priceCzk,
        evaluatedAt: row.evaluatedAt,
        confirmedAt: row.statusChanges[0]?.createdAt ?? null,
        paymentPeriodStartedAt: row.paymentPeriodStartedAt,
        fixedPaymentDate: row.term,
        paymentReminderSentAt: row.paymentReminderSentAt,
        paymentReminderDeliveredAt: row.paymentReminderDeliveredAt,
        reminderDisabled: row.application.paymentReminderDisabledAt !== null,
        payments: row.payments,
      })),
    }
  }
}
