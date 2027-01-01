import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"
import { paymentSearch } from "@/features/event-overview/lib/payment-search"

export const PAYMENT_STATUS_FILTERS = [
  "ALL",
  "DEBT",
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
] as const
export const REMINDER_FILTERS = ["ALL", "SENT", "NOT_SENT"] as const

export type PaymentStatusFilter = (typeof PAYMENT_STATUS_FILTERS)[number]
export type ReminderFilter = (typeof REMINDER_FILTERS)[number]
export type PaymentFilters = {
  status: PaymentStatusFilter
  reminder: ReminderFilter
  search: string
  termId: string
}
/** `undefined` until the event is loaded. */
export type PaymentFilterTerms =
  { id: string; name: string | null; startsOn: string; endsOn: string }[] | undefined

export const NO_PAYMENT_FILTERS: PaymentFilters = {
  status: "ALL",
  reminder: "ALL",
  search: "",
  termId: "ALL",
}

export const hasPaymentFilters = ({ search, termId, status, reminder }: PaymentFilters) =>
  search !== "" || termId !== "ALL" || status !== "ALL" || reminder !== "ALL"

export function matchesStatus(
  entry: PaymentOverviewEntry,
  status: PaymentStatusFilter,
  reminder: ReminderFilter,
) {
  const isPaymentMatch =
    status === "ALL" ||
    (status === "DEBT" && entry.amountOwedCzk > 0) ||
    (status === "OVERDUE"
      ? entry.overdue
      : status === "PAID"
        ? ["PAID", "OVERPAID", "NOTHING_DUE"].includes(entry.paymentStatus)
        : entry.paymentStatus === status)
  const isReminderMatch =
    reminder === "ALL" ||
    (reminder === "SENT"
      ? entry.reminderCount > 0 && entry.amountOwedCzk > 0
      : entry.reminderCount === 0)
  return isPaymentMatch && isReminderMatch
}

/** The rows the filters and the search leave in the table. */
export function filterPayments(
  entries: PaymentOverviewEntry[],
  { status, reminder, search, termId }: PaymentFilters,
): PaymentOverviewEntry[] {
  const searchFilter = paymentSearch(search, entries)
  return entries.filter(
    (entry) =>
      matchesStatus(entry, status, reminder) &&
      (termId === "ALL" || entry.termId === termId) &&
      searchFilter.matches(entry),
  )
}
