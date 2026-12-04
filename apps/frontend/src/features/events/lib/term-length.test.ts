import { describe, expect, it } from "vitest"

import { isWithinMaxTermLength } from "@/features/events/lib/term-length"

describe("isWithinMaxTermLength (D-297)", () => {
  it("accepts exactly one calendar year and rejects one day more", () => {
    expect(isWithinMaxTermLength("2027-07-01", "2028-07-01")).toBe(true)
    expect(isWithinMaxTermLength("2027-07-01", "2028-07-02")).toBe(false)
  })

  it("lets a term starting on 29 February end on 28 February", () => {
    expect(isWithinMaxTermLength("2028-02-29", "2029-02-28")).toBe(true)
    expect(isWithinMaxTermLength("2028-02-29", "2029-03-01")).toBe(false)
  })

  it("does not limit the start", () => {
    expect(isWithinMaxTermLength("1990-05-01", "1990-05-10")).toBe(true)
    expect(isWithinMaxTermLength("9999-01-01", "9999-12-31")).toBe(true)
  })
})
