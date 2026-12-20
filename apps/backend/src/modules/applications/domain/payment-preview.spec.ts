import { computePaymentPreview } from "./payment-preview"

const term = (
  number: number,
  priceCzk: number,
  paid: number[] = [],
): Parameters<typeof computePaymentPreview>[0][number] => ({
  applicationTermId: `at${number}`,
  termId: `t${number}`,
  termNumber: number,
  startsOn: new Date(`2027-07-0${number}`),
  status: "CONFIRMED",
  priceCzk,
  payments: paid.map((amountCzk) => ({ amountCzk })),
})

describe("computePaymentPreview", () => {
  it.each([
    [1000, 1900, 0],
    [2900, 0, 0],
    [3000, 0, 100],
  ])("payment of %i against a debt of 2900", (amount, debtCzk, overpaymentCzk) => {
    expect(computePaymentPreview([term(1, 2900)], amount)).toEqual({
      paidCzk: amount,
      debtCzk,
      overpaymentCzk,
      isOverpaymentIncrease: overpaymentCzk > 0,
    })
  })

  // D-087, D-088: the surplus joins the overpayment of the last term and reduces no other debt.
  it("splits a summary payment over the terms and reports only the added overpayment", () => {
    const terms = [term(1, 2900), term(2, 1000, [1500])]
    expect(computePaymentPreview(terms, 1000)).toMatchObject({ debtCzk: 1900, overpaymentCzk: 0 })
    expect(computePaymentPreview(terms, 3000)).toEqual({
      paidCzk: 4500,
      debtCzk: 0,
      overpaymentCzk: 100,
      isOverpaymentIncrease: true,
    })
    expect(computePaymentPreview([term(1, 2000), term(2, 3000)], 2500)).toMatchObject({
      debtCzk: 2500,
      overpaymentCzk: 0,
    })
  })

  it("reports the total overpayment of one chosen term", () => {
    expect(computePaymentPreview([term(1, 1000, [1500])], 100, "t1")).toEqual({
      paidCzk: 1600,
      debtCzk: 0,
      overpaymentCzk: 600,
      isOverpaymentIncrease: false,
    })
  })

  it("refuses a foreign term and an application with no term to take the money", () => {
    expect(computePaymentPreview([term(1, 1000)], 100, "t9")).toBe(
      "PAYMENT_TERM_NOT_IN_APPLICATION",
    )
    expect(computePaymentPreview([{ ...term(1, 1000), status: "ARCHIVED" }], 100)).toBe(
      "VALIDATION_FAILED",
    )
  })
})
