import { describe, expect, it } from "vitest"

import type { PaymentTerm } from "@/features/event-overview/api/payments"
import { shownPaymentTerms } from "@/features/event-overview/components/PaymentDetail/lib/shown-payment-terms"

const term = (termId: string, rest: Partial<PaymentTerm>): PaymentTerm => ({
  termId,
  termNumber: 1,
  name: null,
  variableSymbol: "1001",
  status: "CONFIRMED",
  priceCzk: 1000,
  startsOn: "2027-07-01",
  endsOn: "2027-07-07",
  dueCzk: 1000,
  paidCzk: 0,
  owedCzk: 1000,
  refundableCzk: 0,
  retainedCzk: 0,
  retainedOn: null,
  paymentStatus: "UNPAID",
  paymentDueAt: null,
  paymentReminderSentAt: null,
  paymentReminderDeliveredAt: null,
  paymentReminderSentByName: null,
  ...rest,
})

describe("shownPaymentTerms", () => {
  it("puts unpaid terms first, then the paid and the waitlisted ones", () => {
    const terms = [
      term("waitlisted", { status: "WAITLISTED" }),
      term("paid", { paymentStatus: "PAID" }),
      term("unpaid", {}),
    ]
    expect(shownPaymentTerms(terms).map(({ termId }) => termId)).toEqual([
      "unpaid",
      "paid",
      "waitlisted",
    ])
  })

  it("shows a cancelled term only while it holds money", () => {
    const terms = [
      term("empty", { status: "CANCELLED" }),
      term("overpaid", { status: "CANCELLED", paidCzk: 500 }),
    ]
    expect(shownPaymentTerms(terms).map(({ termId }) => termId)).toEqual(["overpaid"])
  })
})
