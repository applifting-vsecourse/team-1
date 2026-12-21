import { planPaymentPeriodChange } from "./payment-period"

describe("planPaymentPeriodChange", () => {
  it("records the replaced value only when the period really changes", () => {
    expect(planPaymentPeriodChange(10, 21)).toEqual({ previousDays: 10, days: 21 })
    expect(planPaymentPeriodChange(10, 10)).toBeNull()
  })
})
