import {
  nextReminderAttemptInMs,
  PaymentApplication,
  paymentSummary,
  PaymentTerm,
} from "@/modules/payments/domain/payment"

const term = (id: string, number: number, priceCzk: number, paidCzk: number): PaymentTerm => ({
  applicationTermId: `at${number}`,
  termId: id,
  termNumber: number,
  termName: null,
  status: "CONFIRMED",
  priceCzk,
  startsOn: new Date(Date.UTC(2027, 6, 10 + number * 7)),
  endsOn: new Date(Date.UTC(2027, 6, 16 + number * 7)),
  confirmedAt: new Date("2026-10-01T12:30:00Z"),
  paymentPeriodStartedAt: null,
  paymentReminderSentAt: null,
  paymentReminderDeliveredAt: null,
  paymentReminderSentByName: null,
  payments: paidCzk
    ? [
        {
          id: `p${number}`,
          receiptId: `r${number}`,
          correctsReceiptId: null,
          isSummary: false,
          cancelledAt: null,
          amountCzk: paidCzk,
          recordedByName: "Eva",
          createdAt: new Date(Date.UTC(2027, 2, number)),
        },
      ]
    : [],
})

const application = (terms: PaymentTerm[]): PaymentApplication => ({
  id: "a1",
  eventId: "e1",
  eventName: "Camp",
  paymentPeriod: { days: 10, changes: [] },
  bankAccount: "123456789/0800",
  number: 12,
  firstName: "Adam",
  pronouns: null,
  lastName: "Test",
  individualAccommodation: false,
  accommodationRequest: null,
  nextReminderAttemptAt: null,
  paymentReminderDisabledAt: null,
  paymentReminderDisabledByName: null,
  birthDate: new Date("2011-05-04"),
  gender: "MALE",
  email: "eva.mala@example.cz",
  phone: "+420777123456",
  terms,
})

it("reports the remaining wait, zero once due and null without an active reminder", () => {
  const now = Date.now()
  expect(nextReminderAttemptInMs(new Date(now + 60_000), now)).toBe(60_000)
  expect(nextReminderAttemptInMs(new Date(now - 1), now)).toBe(0)
  expect(nextReminderAttemptInMs(null, now)).toBeNull()
})

describe("paymentSummary editing", () => {
  it("is editable while a term that is not cancelled has not ended", () => {
    // `term` ends on 2027-07-23 and later.
    const input = application([term("t1", 1, 4900, 0)])
    expect(paymentSummary(input, new Date("2027-07-23T10:00:00Z")).isEditable).toBe(true)
    expect(paymentSummary(input, new Date("2027-07-24T10:00:00Z")).isEditable).toBe(false)
  })

  it("is not editable when the only term is cancelled", () => {
    const cancelled = { ...term("t1", 1, 4900, 0), status: "CANCELLED" as const }
    expect(paymentSummary(application([cancelled]), new Date("2027-07-01")).isEditable).toBe(false)
  })
})

describe("paymentSummary deadlines", () => {
  it("counts from confirmation when no correction has restarted the period", () => {
    const input = application([term("t1", 1, 4900, 0)])
    expect(paymentSummary(input).terms[0].paymentDueAt).toEqual(new Date("2026-10-11T12:30:00Z"))
  })

  it("uses the event payment period for the renewed deadline and hides it after settlement", () => {
    const indebted = term("t1", 1, 4900, 500)
    indebted.paymentPeriodStartedAt = new Date("2026-10-31T12:30:00Z")
    const input = { ...application([indebted]), paymentPeriod: { days: 7, changes: [] } }
    expect(paymentSummary(input).terms[0].paymentDueAt).toEqual(new Date("2026-11-07T12:30:00Z"))
    indebted.payments[0]!.amountCzk = 4900
    expect(paymentSummary(input).terms[0].paymentDueAt).toBeNull()
  })
})

describe("paymentSummary refund", () => {
  it("keeps corrected original values in history but excludes them from debt", () => {
    const original = term("t1", 1, 4900, 500)
    original.payments[0]!.cancelledAt = new Date(Date.UTC(2027, 2, 2))
    original.payments.push({
      id: "p-new",
      receiptId: "r-new",
      correctsReceiptId: "r1",
      isSummary: false,
      cancelledAt: null,
      amountCzk: 700,
      recordedByName: "Eva",
      createdAt: new Date(Date.UTC(2027, 2, 2)),
    })
    const summary = paymentSummary(application([original]))
    expect(summary.terms[0].paidCzk).toBe(700)
    expect(summary.terms[0].owedCzk).toBe(4200)
    expect(
      summary.receipts.map((receipt) => [
        receipt.amountCzk,
        receipt.cancelledAt !== null,
        receipt.correctsReceiptId,
      ]),
    ).toEqual([
      [500, true, null],
      [700, false, "r1"],
    ])
    // Removing the replacement must preserve the correction trail as well.
    original.payments[1]!.cancelledAt = new Date(Date.UTC(2027, 2, 3))
    const removed = paymentSummary(application([original]))
    expect(removed.terms[0].paidCzk).toBe(0)
    expect(removed.receipts).toHaveLength(2)
    expect(removed.receipts[1].correctsReceiptId).toBe("r1")
  })

  it("offers no refund without an overpayment", () => {
    const summary = paymentSummary(application([term("t1", 1, 4900, 4900), term("t2", 2, 5600, 0)]))
    expect(summary.refundableTermId).toBeNull()
    expect(summary.terms.map((item) => item.refundableCzk)).toEqual([0, 0])
  })

  it("limits the refund of a term by its own overpayment", () => {
    const summary = paymentSummary(application([term("t1", 1, 4900, 5400), term("t2", 2, 5600, 0)]))
    expect(summary.refundableTermId).toBe("t1")
    expect(summary.terms.map((item) => item.refundableCzk)).toEqual([500, 0])
  })

  it("does not set an overpaid term off against a debt of another term", () => {
    const summary = paymentSummary(
      application([term("t1", 1, 4900, 5400), term("t2", 2, 5600, 100)]),
    )
    expect(summary.terms.find((item) => item.termId === "t1")?.refundableCzk).toBe(500)
    expect(summary.terms.find((item) => item.termId === "t2")?.refundableCzk).toBe(0)
  })

  it("names the most overpaid term first", () => {
    const summary = paymentSummary(
      application([term("t1", 1, 4900, 5100), term("t2", 2, 5600, 6600)]),
    )
    expect(summary.refundableTermId).toBe("t2")
    expect(summary.terms.map((item) => item.refundableCzk)).toEqual([200, 1000])
  })
})

describe("paymentSummary with a kept amount (D-266)", () => {
  const cancelledTerm = (paidCzk: number, retainedCzk: number): PaymentTerm => ({
    ...term("t1", 1, 4900, paidCzk),
    status: "CANCELLED",
    retainedCzk,
  })
  const summary = (paidCzk: number, retainedCzk: number) =>
    paymentSummary(application([cancelledTerm(paidCzk, retainedCzk)]), new Date("2027-07-01"))

  it("counts the overpayment of the whole application after the kept amount, like the term card", () => {
    const result = summary(2000, 1500)
    expect(result.terms[0].refundableCzk).toBe(500)
    expect(-result.amountOwedCzk).toBe(500)
    expect(result.amountPaidCzk).toBe(2000)
  })

  it("has no overpayment left when everything is kept", () => {
    const result = summary(2000, 2000)
    expect(result.terms[0].refundableCzk).toBe(0)
    expect(result.amountOwedCzk).toBe(0)
  })
})
