import type { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import {
  computeOverviewPaymentDeadline,
  type FixedPaymentDate,
  type PaymentPeriod,
} from "@/modules/applications/domain/payment-deadline"
import { isPaymentReminderSendable } from "@/modules/applications/domain/payment-reminder"
import {
  computePayableAmount,
  computeRefundableAmount,
  computeTermDue,
  computeTermOwed,
  computeTermPaid,
  computeTermPaymentStatus,
  PaymentStatus,
  termHasDebt,
} from "@/modules/applications/domain/pricing"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"

export type PaymentOverviewTerm = {
  applicationTermId: string
  applicationNumber: number
  termNumber: number
  applicationId: string
  firstName: string
  lastName: string
  email: string
  phone: string | null
  termId: string
  termName: string | null
  startsOn: Date
  endsOn: Date
  priceCzk: number
  evaluatedAt: Date
  confirmedAt: Date | null
  paymentPeriodStartedAt: Date | null
  fixedPaymentDate?: FixedPaymentDate
  paymentReminderSentAt: Date | null
  paymentReminderDeliveredAt: Date | null
  reminderDisabled: boolean
  payments: { amountCzk: number }[]
}

export type OutstandingOverpaymentTerm = Omit<
  PaymentOverviewTerm,
  | "evaluatedAt"
  | "confirmedAt"
  | "paymentPeriodStartedAt"
  | "paymentReminderSentAt"
  | "paymentReminderDeliveredAt"
  | "reminderDisabled"
  | "applicationTermId"
  | "email"
  | "phone"
> & { status: ApplicationTermStatus; retainedCzk?: number }

export function outstandingOverpayments(terms: OutstandingOverpaymentTerm[]) {
  return terms.flatMap(({ termNumber, priceCzk, payments, retainedCzk, ...term }) => {
    const amountCzk = computeRefundableAmount(
      computeTermDue({ status: term.status, priceCzk }),
      computeTermPaid(payments),
      retainedCzk ?? 0,
    )
    if (amountCzk === 0) return []
    return [
      {
        ...term,
        variableSymbol: variableSymbol(term.applicationNumber, termNumber),
        summaryVariableSymbol: variableSymbol(term.applicationNumber),
        amountCzk,
      },
    ]
  })
}

export type PaymentOverviewEntry = {
  applicationTermId: string
  applicationNumber: number
  variableSymbol: string
  summaryVariableSymbol: string
  payableCzk: number
  applicationId: string
  firstName: string
  lastName: string
  email: string
  phone: string | null
  termId: string
  termName: string | null
  startsOn: Date
  endsOn: Date
  paymentStatus: PaymentStatus
  amountDueCzk: number
  amountPaidCzk: number
  amountOwedCzk: number
  paymentDueAt: Date
  overdue: boolean
  reminderCount: number
  lastReminderAt: Date | null
  /** When the queue delivered it; null while the message waits or its result is unknown. */
  lastReminderDeliveredAt: Date | null
  /** Past due and not switched off: the organizer can send it now, again if it already went out. */
  reminderPending: boolean
  reminderDisabled: boolean
}

type DebtByReminder = { ALL: number; SENT: number; NOT_SENT: number }
type StatusFilter = "ALL" | "OVERDUE" | "UNPAID" | "PARTIALLY_PAID" | "PAID"

function debtByReminder(entries: PaymentOverviewEntry[]): DebtByReminder {
  const amounts = (rows: PaymentOverviewEntry[]): number =>
    computePayableAmount(rows.map((row) => row.amountOwedCzk))
  return {
    ALL: amounts(entries),
    SENT: amounts(entries.filter((row) => row.reminderCount > 0)),
    NOT_SENT: amounts(entries.filter((row) => row.reminderCount === 0)),
  }
}

export type PaymentOverview = {
  debtByFilter: Record<StatusFilter, DebtByReminder>
  remindedDebtorCount: number
  totalDebtCzk: number
  debtorCount: number
  overdueCount: number
  entries: PaymentOverviewEntry[]
}

/** Each row is one confirmed application in a term; totals count debt, not overpayments. */
export function paymentOverview(
  terms: PaymentOverviewTerm[],
  paymentPeriod: PaymentPeriod,
  now: Date,
): PaymentOverview {
  const entries = terms.map((term): PaymentOverviewEntry => {
    const current = { status: "CONFIRMED" as const, priceCzk: term.priceCzk }
    const amountPaidCzk = computeTermPaid(term.payments)
    const amountOwedCzk = computeTermOwed(current, term.payments)
    const paymentDueAt = computeOverviewPaymentDeadline({
      confirmedAt: term.confirmedAt ?? term.evaluatedAt,
      paymentPeriodStartedAt: term.paymentPeriodStartedAt,
      startsOn: term.startsOn,
      fixedPaymentDate: term.fixedPaymentDate,
      paymentPeriod,
    })
    return {
      applicationTermId: term.applicationTermId,
      applicationId: term.applicationId,
      applicationNumber: term.applicationNumber,
      variableSymbol: variableSymbol(term.applicationNumber, term.termNumber),
      summaryVariableSymbol: variableSymbol(term.applicationNumber),
      payableCzk: computePayableAmount([amountOwedCzk]),
      firstName: term.firstName,
      lastName: term.lastName,
      email: term.email,
      phone: term.phone,
      termId: term.termId,
      termName: term.termName,
      startsOn: term.startsOn,
      endsOn: term.endsOn,
      paymentStatus: computeTermPaymentStatus(current, term.payments),
      amountDueCzk: term.priceCzk,
      amountPaidCzk,
      amountOwedCzk,
      paymentDueAt,
      overdue: amountOwedCzk > 0 && paymentDueAt.getTime() <= now.getTime(),
      reminderCount: term.paymentReminderSentAt === null ? 0 : 1,
      lastReminderAt: term.paymentReminderSentAt,
      lastReminderDeliveredAt: term.paymentReminderDeliveredAt,
      // The overview is only served with the Payments module on.
      reminderPending: isPaymentReminderSendable(
        {
          status: "CONFIRMED",
          owedCzk: amountOwedCzk,
          paymentDeadline: paymentDueAt,
          paymentReminderSentAt: term.paymentReminderSentAt,
          reminderDisabled: term.reminderDisabled,
          paymentsModuleEnabled: true,
        },
        now,
      ),
      reminderDisabled: term.reminderDisabled,
    }
  })
  entries.sort(
    (a, b) =>
      a.paymentDueAt.getTime() - b.paymentDueAt.getTime() ||
      a.lastName.localeCompare(b.lastName) ||
      a.firstName.localeCompare(b.firstName),
  )
  // Same predicate as the "debt" filter of the applications list, so the counts agree (US-51).
  const debtors = new Set(
    terms
      .filter((term) =>
        termHasDebt({ status: "CONFIRMED", priceCzk: term.priceCzk }, term.payments),
      )
      .map((term) => term.applicationId),
  )
  const overdue = new Set(
    entries.filter((entry) => entry.overdue).map((entry) => entry.applicationId),
  )
  const debtByFilter = {
    ALL: debtByReminder(entries),
    OVERDUE: debtByReminder(entries.filter((entry) => entry.overdue)),
    UNPAID: debtByReminder(entries.filter((entry) => entry.paymentStatus === "UNPAID")),
    PARTIALLY_PAID: debtByReminder(
      entries.filter((entry) => entry.paymentStatus === "PARTIALLY_PAID"),
    ),
    PAID: debtByReminder(
      entries.filter((entry) => ["PAID", "OVERPAID", "NOTHING_DUE"].includes(entry.paymentStatus)),
    ),
  }
  const remindedDebtors = new Set(
    entries
      .filter((entry) => entry.reminderCount > 0 && entry.amountOwedCzk > 0)
      .map((entry) => entry.applicationId),
  )
  return {
    totalDebtCzk: debtByFilter.ALL.ALL,
    debtByFilter,
    remindedDebtorCount: remindedDebtors.size,
    debtorCount: debtors.size,
    overdueCount: overdue.size,
    entries,
  }
}
