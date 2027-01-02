import { describe, expect, it } from "vitest"

import { haveDatesChanged, termSteps } from "./term-step"

const term = { startsOn: "2099-07-14", endsOn: "2099-07-18", paymentDueOn: "2099-07-12" }

describe("termSteps", () => {
  it("requires a second step when payment would be due on the new start", () => {
    expect(termSteps(true, term, "2099-07-12")).toEqual(["period", "due"])
  })
  it("preserves the single step when the deadline still fits, payment is relative or the term has begun", () => {
    expect(termSteps(true, term, "2099-07-13")).toEqual(["single"])
    expect(termSteps(false, term, "2099-07-12")).toEqual(["single"])
    expect(termSteps(true, term, "2000-01-01")).toEqual(["single"])
    expect(termSteps(true, null, "2099-07-12")).toEqual(["single"])
    expect(termSteps(true, term, "2099-07-12", true)).toEqual(["period", "due", "launch"])
    expect(termSteps(false, null, "2099-07-12", true)).toEqual(["period", "launch"])
  })
  it("warns about stays only for a complete changed range", () => {
    expect(haveDatesChanged(term, term.startsOn, "")).toBe(false)
    expect(haveDatesChanged(term, term.startsOn, term.endsOn)).toBe(false)
    expect(haveDatesChanged(term, term.startsOn, "2099-07-19")).toBe(true)
  })
})
