import type { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { PaymentOverview } from "@/modules/overview/domain/payment-overview"
import { nextReminderAttemptInMs } from "@/modules/payments/domain/payment"
import { ApiProperty } from "@nestjs/swagger"

class PaymentOverviewEntryDto {
  @ApiProperty() variableSymbol!: string
  @ApiProperty() summaryVariableSymbol!: string
  @ApiProperty() payableCzk!: number
  @ApiProperty() applicationTermId!: string
  @ApiProperty() applicationId!: string
  @ApiProperty() applicationNumber!: number
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
  @ApiProperty() email!: string
  @ApiProperty({ nullable: true, type: String }) phone!: string | null
  @ApiProperty() termId!: string
  @ApiProperty({ nullable: true, type: String }) termName!: string | null
  @ApiProperty() startsOn!: string
  @ApiProperty() endsOn!: string
  @ApiProperty({ enum: ["NOTHING_DUE", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERPAID"] })
  paymentStatus!: string
  @ApiProperty() amountDueCzk!: number
  @ApiProperty() amountPaidCzk!: number
  @ApiProperty() amountOwedCzk!: number
  @ApiProperty() paymentDueAt!: string
  @ApiProperty() overdue!: boolean
  @ApiProperty() reminderCount!: number
  @ApiProperty({ nullable: true, type: String }) lastReminderAt!: string | null
  @ApiProperty({ nullable: true, type: String }) lastReminderDeliveredAt!: string | null
  @ApiProperty({
    description:
      "Overdue and not switched off: the organizer can send the reminder now, even if one was sent",
  })
  reminderPending!: boolean
  @ApiProperty({ description: "The reminder is switched off for the application" })
  reminderDisabled!: boolean
}

class DebtByReminderDto {
  @ApiProperty() ALL!: number
  @ApiProperty() SENT!: number
  @ApiProperty() NOT_SENT!: number
}
class DebtByFilterDto {
  @ApiProperty({ type: DebtByReminderDto }) ALL!: DebtByReminderDto
  @ApiProperty({ type: DebtByReminderDto }) UNPAID!: DebtByReminderDto
  @ApiProperty({ type: DebtByReminderDto }) PARTIALLY_PAID!: DebtByReminderDto
  @ApiProperty({ type: DebtByReminderDto }) OVERDUE!: DebtByReminderDto
  @ApiProperty({ type: DebtByReminderDto }) PAID!: DebtByReminderDto
}
export class PaymentOverviewResponseDto {
  @ApiProperty({ type: DebtByFilterDto }) debtByFilter!: DebtByFilterDto
  @ApiProperty() remindedDebtorCount!: number
  @ApiProperty() totalDebtCzk!: number
  @ApiProperty() debtorCount!: number
  @ApiProperty() overdueCount!: number
  @ApiProperty({ nullable: true, type: Number, minimum: 0 }) nextReminderAttemptInMs!: number | null
  @ApiProperty({ type: [PaymentOverviewEntryDto] }) entries!: PaymentOverviewEntryDto[]

  @ApiProperty({
    nullable: true,
    type: String,
    description: "Last successful bank statement upload of the event; null until the first one",
  })
  lastStatementUploadedAt!: string | null

  static fromDomain(
    data: PaymentOverview & {
      lastStatementUploadedAt: Date | null
      nextReminderAttemptAt: Date | null
    },
  ): PaymentOverviewResponseDto {
    return {
      lastStatementUploadedAt: data.lastStatementUploadedAt?.toISOString() ?? null,
      totalDebtCzk: data.totalDebtCzk,
      debtByFilter: data.debtByFilter,
      remindedDebtorCount: data.remindedDebtorCount,
      debtorCount: data.debtorCount,
      overdueCount: data.overdueCount,
      nextReminderAttemptInMs: nextReminderAttemptInMs(data.nextReminderAttemptAt, Date.now()),
      entries: data.entries.map((entry) => ({
        ...entry,
        startsOn: entry.startsOn.toISOString().slice(0, 10),
        endsOn: entry.endsOn.toISOString().slice(0, 10),
        paymentDueAt: entry.paymentDueAt.toISOString(),
        lastReminderAt: entry.lastReminderAt?.toISOString() ?? null,
        lastReminderDeliveredAt: entry.lastReminderDeliveredAt?.toISOString() ?? null,
      })),
    }
  }
}

export class OutstandingOverpaymentDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() applicationNumber!: number
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
  @ApiProperty() termId!: string
  @ApiProperty({ nullable: true, type: String }) termName!: string | null
  @ApiProperty() startsOn!: string
  @ApiProperty() endsOn!: string
  @ApiProperty({ enum: ["CONFIRMED", "WAITLISTED", "TO_EVALUATE", "CANCELLED", "ARCHIVED"] })
  status!: ApplicationTermStatus
  @ApiProperty() variableSymbol!: string
  @ApiProperty() summaryVariableSymbol!: string
  @ApiProperty() amountCzk!: number
}
