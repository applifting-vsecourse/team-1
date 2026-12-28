import { computeRefundableAmount } from "@/modules/applications/domain/pricing"
import { outstandingOverpayments } from "@/modules/overview/domain/payment-overview"
import { checkCancellationFee, checkRetainedRefund, termOverpayment } from "./cancellation-fee"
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

describe("checkRetainedRefund", () => {
  it("returns the kept amount up to what is kept, once there is no overpayment", () => {
    expect(checkRetainedRefund(cancelled(2000, 2000), 500)).toEqual({ ok: true })
    expect(checkRetainedRefund(cancelled(2000, 2000), 2001)).toEqual({
      ok: false,
      error: "CANCELLATION_FEE_REFUND_EXCEEDS_RETAINED",
      maximum: 2000,
    })
  })

  it("waits for the overpayment to be returned first and needs a kept amount", () => {
    expect(checkRetainedRefund(cancelled(2000, 500), 100)).toMatchObject({
      error: "CANCELLATION_FEE_OVERPAYMENT_FIRST",
    })
    expect(checkRetainedRefund(cancelled(2000), 100)).toMatchObject({
      error: "CANCELLATION_FEE_NOT_FOUND",
    })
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
