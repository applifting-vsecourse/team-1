import { computeRefundableAmount } from "@/modules/applications/domain/pricing"
import { outstandingOverpayments } from "@/modules/overview/domain/payment-overview"
import {
  checkCancellationFee,
  checkRefundSource,
  checkRetainedCovered,
  planFeeDelete,
  planFeeWrite,
  planRetainedRefund,
  splitRefund,
  termOverpayment,
} from "./cancellation-fee"
import { eventResult } from "./event-result"

const cancelled = (paidCzk: number, retainedCzk = 0) => ({
  status: "CANCELLED" as const,
  priceCzk: 4900,
  paidCzk,
  retainedCzk,
})

describe("overpayment with a kept amount (D-266)", () => {
  it("is paid − refunds − kept, and 0 when everything is kept", () => {
    expect(termOverpayment(cancelled(2000))).toBe(2000)
    expect(termOverpayment(cancelled(2000, 500))).toBe(1500)
    expect(termOverpayment(cancelled(2000, 2000))).toBe(0)
    expect(computeRefundableAmount(0, 2000, 2500)).toBe(0)
  })

  it("treats a refund as already taken off the paid amount", () => {
    // 2 000 paid, 500 returned: 1 500 paid; keeping 1 000 leaves 500.
    expect(termOverpayment(cancelled(1500, 1000))).toBe(500)
  })
})

describe("checkCancellationFee", () => {
  it("accepts an amount up to the overpayment", () => {
    expect(checkCancellationFee(cancelled(2000), 2000)).toEqual({ ok: true })
    expect(checkCancellationFee(cancelled(2000), 500)).toEqual({ ok: true })
  })

  it("refuses more than the overpayment and names the maximum", () => {
    expect(checkCancellationFee(cancelled(2000), 2001)).toEqual({
      ok: false,
      error: "CANCELLATION_FEE_EXCEEDS_OVERPAYMENT",
      maximum: 2000,
    })
  })

  it("counts the amount already kept when it is changed", () => {
    expect(checkCancellationFee(cancelled(2000, 500), 2000)).toEqual({ ok: true })
    expect(checkCancellationFee(cancelled(2000, 500), 2500)).toMatchObject({
      ok: false,
      maximum: 2000,
    })
  })

  it("is for a cancelled term only", () => {
    expect(checkCancellationFee({ ...cancelled(2000), status: "CONFIRMED" }, 100)).toEqual({
      ok: false,
      error: "CANCELLATION_FEE_TERM_NOT_CANCELLED",
    })
  })

  it("refuses a zero or a fractional amount", () => {
    expect(checkCancellationFee(cancelled(2000), 0)).toMatchObject({ ok: false })
    expect(checkCancellationFee(cancelled(2000), 10.5)).toMatchObject({ ok: false })
  })
})

describe("checkRefundSource", () => {
  const confirmed = { overpaymentCzk: 0, retainedCzk: 2000 }

  it("accepts the refund when both balances match the preview", () => {
    expect(checkRefundSource({ ...confirmed }, confirmed)).toEqual({ ok: true })
  })

  it("rejects a change to the kept amount alone even when the refund still fits", () => {
    const current = { overpaymentCzk: 0, retainedCzk: 1900 }
    expect(splitRefund(current.overpaymentCzk, current.retainedCzk, 500).ok).toBe(true)
    expect(checkRefundSource(current, confirmed)).toEqual({
      ok: false,
      error: "REFUND_SPLIT_CHANGED",
    })
  })

  it("rejects a change to the overpayment alone", () => {
    expect(checkRefundSource({ ...confirmed, overpaymentCzk: 100 }, confirmed)).toEqual({
      ok: false,
      error: "REFUND_SPLIT_CHANGED",
    })
  })
})

describe("splitRefund (D-392)", () => {
  // Paid 3 000, kept 2 000, so the overpayment is 1 000.
  const split = (amountCzk: number) => splitRefund(1000, 2000, amountCzk)

  it("takes the overpayment first and the rest from the kept amount", () => {
    expect(split(1500)).toEqual({
      ok: true,
      overpaymentCzk: 1000,
      retainedCzk: 2000,
      fromRetainedCzk: 500,
      overpaymentAfterCzk: 0,
      retainedAfterCzk: 1500,
    })
    expect(split(600)).toMatchObject({ fromRetainedCzk: 0, overpaymentAfterCzk: 400 })
    expect(split(1000)).toMatchObject({ fromRetainedCzk: 0, overpaymentAfterCzk: 0 })
  })

  it("allows exactly the sum of both and refuses a koruna more", () => {
    expect(split(3000)).toMatchObject({ ok: true, retainedAfterCzk: 0 })
    expect(split(3001)).toEqual({
      ok: false,
      error: "CANCELLATION_FEE_REFUND_EXCEEDS_AVAILABLE",
      maximum: 3000,
      source: { overpaymentCzk: 1000, retainedCzk: 2000 },
    })
  })

  it("needs a kept amount and a whole positive amount", () => {
    expect(splitRefund(1000, 0, 100)).toMatchObject({ error: "CANCELLATION_FEE_NOT_FOUND" })
    expect(split(0)).toMatchObject({ ok: false })
    expect(split(1.5)).toMatchObject({ ok: false })
  })
})

describe("the kept amount in the event result and the overpayments list", () => {
  const total = { plan: 0, paid: 0, forecast: 0 }

  it("does not count a kept amount as an overpayment of the organizer", () => {
    const result = (retainedCzk: number) =>
      eventResult(
        [{ status: "CANCELLED", priceCzk: 4900, payments: [{ amountCzk: 2000 }], retainedCzk }],
        total,
        retainedCzk > 0 ? [{ amount: retainedCzk }] : [],
      )
    expect(result(0).overpayments).toBe(2000)
    expect(result(500)).toMatchObject({ overpayments: 1500, otherIncome: 500 })
    expect(result(2000)).toMatchObject({ overpayments: 0, otherIncome: 2000, balance: 2000 })
  })

  it("drops a term with nothing left from the overpayments list", () => {
    const base = {
      applicationId: "a1",
      applicationNumber: 1,
      firstName: "A",
      lastName: "B",
      termId: "t1",
      termNumber: 1,
      termName: null,
      startsOn: new Date("2027-07-01"),
      endsOn: new Date("2027-07-07"),
      status: "CANCELLED" as const,
      priceCzk: 4900,
      payments: [{ amountCzk: 2000 }],
    }
    expect(
      outstandingOverpayments([{ ...base, retainedCzk: 500 }]).map((e) => e.amountCzk),
    ).toEqual([1500])
    expect(outstandingOverpayments([{ ...base, retainedCzk: 2000 }])).toEqual([])
  })
})

describe("planning a change of the kept amount", () => {
  it("creates the first write and updates a later one", () => {
    expect(planFeeWrite(cancelled(2000), 500)).toEqual({
      income: "create",
      kind: "WRITTEN",
      amountCzk: 500,
      balanceCzk: 500,
    })
    expect(planFeeWrite(cancelled(2000, 500), 800)).toMatchObject({
      income: "update",
      kind: "EDITED",
      balanceCzk: 800,
    })
  })

  it("deletes the income and records the amount that was kept", () => {
    expect(planFeeDelete(cancelled(2000, 500))).toEqual({
      income: "delete",
      kind: "DELETED",
      amountCzk: 500,
      balanceCzk: 0,
    })
  })

  it("keeps the income after a partial refund and removes it at zero", () => {
    expect(planRetainedRefund(cancelled(1000, 1000), 100)).toMatchObject({
      income: "update",
      balanceCzk: 900,
    })
    expect(planRetainedRefund(cancelled(1000, 1000), 1000)).toMatchObject({
      income: "delete",
      balanceCzk: 0,
    })
  })
})

describe("checkRetainedCovered", () => {
  it("accepts terms whose paid amount covers the kept one, or without any", () => {
    expect(checkRetainedCovered([cancelled(2000, 2000), cancelled(0)])).toEqual({ ok: true })
  })

  it("refuses a term whose paid amount fell below the kept one", () => {
    expect(checkRetainedCovered([cancelled(0, 2000)])).toEqual({
      ok: false,
      error: "CANCELLATION_FEE_PAYMENT_UNCOVERED",
    })
    expect(checkRetainedCovered([cancelled(1999, 2000)]).ok).toBe(false)
  })
})
