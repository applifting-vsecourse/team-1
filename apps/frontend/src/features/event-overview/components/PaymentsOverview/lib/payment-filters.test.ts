import { describe, expect, it } from "vitest"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"
import {
  filterPayments,
  hasPaymentFilters,
  NO_PAYMENT_FILTERS,
  type PaymentFilters,
} from "@/features/event-overview/components/PaymentsOverview/lib/payment-filters"

const entry = (
  applicationTermId: string,
  rest: Partial<PaymentOverviewEntry>,
): PaymentOverviewEntry => ({
  applicationTermId,
  applicationId: applicationTermId,
  variableSymbol: "1001",
  summaryVariableSymbol: "1000",
  payableCzk: 0,
  firstName: "Eva",
  lastName: "Test",
  email: "eva@example.com",
  phone: null,
  termId: "t1",
  termName: null,
  startsOn: "2027-07-01",
  endsOn: "2027-07-07",
  paymentStatus: "PAID",
  amountDueCzk: 1000,
  amountPaidCzk: 1000,
  amountOwedCzk: 0,
  paymentDueAt: "2027-06-01",
  overdue: false,
  reminderCount: 0,
  lastReminderAt: null,
  lastReminderDeliveredAt: null,
  reminderPending: false,
  reminderDisabled: false,
  ...rest,
})
const entries = [
  entry("paid", { reminderCount: 1 }),
  entry("overpaid", { paymentStatus: "OVERPAID", amountOwedCzk: -100 }),
  entry("unpaid", { paymentStatus: "UNPAID", amountOwedCzk: 1000, overdue: true }),
  entry("partial", {
    paymentStatus: "PARTIALLY_PAID",
    amountOwedCzk: 500,
    reminderCount: 2,
    termId: "t2",
    firstName: "Jan",
  }),
]
const shown = (filters: Partial<PaymentFilters>) =>
  filterPayments(entries, { ...NO_PAYMENT_FILTERS, ...filters }).map((row) => row.applicationTermId)

describe("filterPayments", () => {
  it("filters by the payment status", () => {
    expect(shown({})).toHaveLength(entries.length)
    expect(shown({ status: "DEBT" })).toEqual(["unpaid", "partial"])
    expect(shown({ status: "OVERDUE" })).toEqual(["unpaid"])
    expect(shown({ status: "PAID" })).toEqual(["paid", "overpaid"])
    expect(shown({ status: "PARTIALLY_PAID" })).toEqual(["partial"])
  })

  it("counts a sent reminder only while there is a debt", () => {
    expect(shown({ reminder: "SENT" })).toEqual(["partial"])
    expect(shown({ reminder: "NOT_SENT" })).toEqual(["overpaid", "unpaid"])
  })

  it("combines the term and the search", () => {
    expect(shown({ termId: "t2" })).toEqual(["partial"])
    expect(shown({ termId: "t1", search: "jan" })).toEqual([])
  })
})

describe("hasPaymentFilters", () => {
  it("is true with any filter set", () => {
    expect(hasPaymentFilters(NO_PAYMENT_FILTERS)).toBe(false)
    expect(hasPaymentFilters({ ...NO_PAYMENT_FILTERS, search: "eva" })).toBe(true)
  })
})
