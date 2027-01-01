import { describe, expect, it } from "vitest"

import { haveDatesChanged, termStep } from "./term-step"

const term = { startsOn: "2099-07-14", endsOn: "2099-07-18", paymentDueOn: "2099-07-12" }

describe("termStep", () => {
  it("requires a second step when payment would be due on the new start", () => {
    expect(termStep(true, term, "2099-07-12", false)).toBe("period")
    expect(termStep(true, term, "2099-07-12", true)).toBe("due")
  })
  it("preserves the single step when the deadline still fits, payment is relative or the term has begun", () => {
    expect(termStep(true, term, "2099-07-13", false)).toBe("single")
    expect(termStep(false, term, "2099-07-12", false)).toBe("single")
    expect(termStep(true, term, "2000-01-01", false)).toBe("single")
    expect(termStep(true, null, "2099-07-12", false)).toBe("single")
  })
  it("warns about stays only for a complete changed range", () => {
    expect(haveDatesChanged(term, term.startsOn, "")).toBe(false)
    expect(haveDatesChanged(term, term.startsOn, term.endsOn)).toBe(false)
    expect(haveDatesChanged(term, term.startsOn, "2099-07-19")).toBe(true)
  })
})
