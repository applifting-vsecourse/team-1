import { describe, expect, it } from "vitest"

import { paymentAmount } from "@/features/event-overview/components/PaymentEditor/lib/payment-editor"

describe("paymentAmount", () => {
  const custom = { amountMode: "custom", payable: 500, isRefund: false, overpayment: 0 }

  it.each([
    ["1,234,567", 1234567],
    ["1,23", undefined],
    ["0", undefined],
    ["2147483647", 2147483647],
    ["2147483648", undefined],
  ])("validates a custom payment of %s", (amount, expected) => {
    expect(paymentAmount({ ...custom, amount }).receipt).toBe(expected)
  })

  it("allows a refund up to and including the overpayment", () => {
    const refund = { ...custom, isRefund: true, overpayment: 300 }
    expect(paymentAmount({ ...refund, amount: "300" })).toMatchObject({
      receipt: 300,
      isOverLimit: false,
    })
    expect(paymentAmount({ ...refund, amount: "301" })).toMatchObject({
      receipt: undefined,
      isOverLimit: true,
    })
  })

  it.each([0, -100])("uses a custom amount when the payable balance is %i", (payable) => {
    expect(
      paymentAmount({ ...custom, amountMode: "remaining", payable, amount: "200" }),
    ).toMatchObject({
      remaining: 0,
      isCustomAmount: true,
      receipt: 200,
    })
  })
})
