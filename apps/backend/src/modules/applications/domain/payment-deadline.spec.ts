import {
  computeOverviewPaymentDeadline,
  computePaymentDeadline,
  paymentPeriodDaysAt,
  type PaymentPeriod,
} from "./payment-deadline"

// 10 days until 5 March, 20 until 10 March, 3 since then. Unordered on purpose.
const period: PaymentPeriod = {
  days: 3,
  changes: [
    { previousDays: 20, changedAt: new Date("2027-03-10T12:00:00Z") },
    { previousDays: 10, changedAt: new Date("2027-03-05T12:00:00Z") },
  ],
}

describe("payment period history (D-156, D-376)", () => {
  it.each([
    ["2027-03-01T00:00:00Z", 10],
    ["2027-03-05T12:00:00Z", 20],
    ["2027-03-08T00:00:00Z", 20],
    ["2027-03-11T00:00:00Z", 3],
  ])("at %s the period is %i days", (at, days) => {
    expect(paymentPeriodDaysAt(period, new Date(at))).toBe(days)
  })

  const confirmed = {
    confirmedAt: new Date("2027-03-01T00:00:00Z"),
    paymentPeriodStartedAt: null,
    startsOn: new Date("2027-07-01T00:00:00Z"),
    paymentPeriod: period,
  }

  it("keeps the deadline of an earlier confirmation", () => {
    expect(computeOverviewPaymentDeadline(confirmed)).toEqual(new Date("2027-03-11T00:00:00Z"))
  })

  it("uses the period valid when a correction restarted it", () => {
    const restartedAt = new Date("2027-03-12T00:00:00Z")
    const expected = new Date("2027-03-15T00:00:00Z")

    expect(
      computeOverviewPaymentDeadline({ ...confirmed, paymentPeriodStartedAt: restartedAt }),
    ).toEqual(expected)
    expect(
      computePaymentDeadline({ paymentPeriodStartedAt: restartedAt, paymentPeriod: period }),
    ).toEqual(expected)
  })

  it("does not move a late confirmation out of overdue when the period is shortened", () => {
    const confirmedAt = new Date("2027-03-01T00:00:00Z")
    expect(
      computeOverviewPaymentDeadline({
        ...confirmed,
        confirmedAt,
        startsOn: new Date("2027-03-08T00:00:00Z"),
      }),
    ).toEqual(confirmedAt)
  })
})
