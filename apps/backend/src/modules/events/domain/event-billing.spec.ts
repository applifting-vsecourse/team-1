import {
  billError,
  canBill,
  invoiceAmounts,
  invoiceDueOn,
  invoiceNumber,
  lastTermEnd,
  nextBillingStatus,
  payError,
} from "@/modules/events/domain/event-billing"

const day = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`)
const ended = { lastTermEndsOn: day("2026-12-01"), today: day("2026-12-26") }

describe("lastTermEnd", () => {
  const early = { endsOn: day("2026-03-01"), cancelledAt: null }
  const late = { endsOn: day("2026-04-01"), cancelledAt: day("2026-02-01") }
  it("uses only the offered terms while any remain", () => {
    expect(lastTermEnd([late, early])).toEqual(early.endsOn)
    expect(lastTermEnd([{ ...late, cancelledAt: null }, early])).toEqual(late.endsOn)
  })
  it("uses the last cancelled term when all are cancelled", () => {
    expect(lastTermEnd([late, { ...early, cancelledAt: late.cancelledAt }])).toEqual(late.endsOn)
  })
  it("has no end without terms", () => expect(lastTermEnd([])).toBeNull())
})

describe("billing status", () => {
  it("only ever moves one step forward", () => {
    expect(nextBillingStatus("UNBILLED")).toBe("BILLED")
    expect(nextBillingStatus("BILLED")).toBe("PAID")
    expect(nextBillingStatus("PAID")).toBeNull()
  })

  it("lets only an unbilled event be billed and only a billed one be paid", () => {
    expect(billError({ status: "UNBILLED", isFree: false, ...ended })).toBeNull()
    expect(billError({ status: "BILLED", isFree: false, ...ended })).toBe("BILLING_STATUS_INVALID")
    expect(billError({ status: "PAID", isFree: false, ...ended })).toBe("BILLING_STATUS_INVALID")
    expect(payError("BILLED")).toBeNull()
    expect(payError("UNBILLED")).toBe("BILLING_STATUS_INVALID")
    expect(payError("PAID")).toBe("BILLING_STATUS_INVALID")
  })

  it("bills an event only once its last term is over", () => {
    const base = { status: "UNBILLED", isFree: false, today: day("2026-12-26") } as const
    expect(billError({ ...base, lastTermEndsOn: day("2026-12-25") })).toBeNull()
    expect(billError({ ...base, lastTermEndsOn: day("2026-12-26") })).toBe("EVENT_NOT_ENDED")
    expect(billError({ ...base, lastTermEndsOn: day("2027-01-01") })).toBe("EVENT_NOT_ENDED")
    expect(billError({ ...base, lastTermEndsOn: null })).toBe("EVENT_NOT_ENDED")
  })

  it("never bills a free event, even one that ended", () => {
    expect(billError({ status: "UNBILLED", isFree: true, ...ended })).toBe(
      "FREE_EVENT_NOT_BILLABLE",
    )
    expect(canBill({ status: "UNBILLED", isFree: true, ...ended })).toBe(false)
    expect(canBill({ status: "UNBILLED", isFree: false, ...ended })).toBe(true)
  })
})

describe("invoice amounts", () => {
  it("adds 21 % VAT of the whole fee, rounded half up to whole CZK", () => {
    expect(invoiceAmounts(2520)).toEqual({ baseCzk: 2520, vatCzk: 529, totalCzk: 3049 })
    // 150 × 0.21 = 31.5 → 32
    expect(invoiceAmounts(150)).toEqual({ baseCzk: 150, vatCzk: 32, totalCzk: 182 })
    // 10 × 0.21 = 2.1 → 2
    expect(invoiceAmounts(10)).toEqual({ baseCzk: 10, vatCzk: 2, totalCzk: 12 })
    expect(invoiceAmounts(0)).toEqual({ baseCzk: 0, vatCzk: 0, totalCzk: 0 })
  })
})

describe("invoice number and due day", () => {
  it("is the year and a six-digit sequence", () => {
    expect(invoiceNumber(2026, 1)).toBe("2026000001")
    expect(invoiceNumber(2027, 123456)).toBe("2027123456")
  })

  it("falls due 30 days after the billing day", () => {
    expect(invoiceDueOn(day("2026-12-26")).toISOString().slice(0, 10)).toBe("2027-01-25")
    expect(invoiceDueOn(day("2027-01-31")).toISOString().slice(0, 10)).toBe("2027-03-02")
  })
})
