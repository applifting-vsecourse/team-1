import { describe, expect, it } from "vitest"

import { planBatchTermDates } from "./batch-term-dates"

const input = {
  period: { startsOn: "2027-07-12", endsOn: "2027-07-18" },
  countText: "2",
  isSeries: true,
  isFixedDateRequired: true,
  today: "2027-07-12",
}

describe("planBatchTermDates", () => {
  it("uses the first term after today for the shared fixed due date", () => {
    expect(planBatchTermDates(input)).toMatchObject({
      count: 2,
      isValidCount: true,
      termPeriods: [input.period, { startsOn: "2027-07-19", endsOn: "2027-07-25" }],
      firstPaymentPeriod: { startsOn: "2027-07-19", endsOn: "2027-07-25" },
    })
  })

  it("requires a fixed date only if at least one term has not begun", () => {
    expect(planBatchTermDates({ ...input, countText: "1" }).firstPaymentPeriod).toBeUndefined()
    expect(
      planBatchTermDates({ ...input, isFixedDateRequired: false }).firstPaymentPeriod,
    ).toBeUndefined()
  })

  it("does not expand a series when the count is outside its allowed range", () => {
    expect(planBatchTermDates({ ...input, countText: "101" })).toMatchObject({
      isValidCount: false,
      termPeriods: [input.period],
    })
  })
})
