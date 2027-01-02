import { describe, expect, it } from "vitest"

import { stepWithError } from "@/features/team/components/TeamMemberDialog/lib/member-steps"

const error = { type: "custom", message: "wrong" }

describe("stepWithError", () => {
  it("finds the step of the wrong field", () => {
    expect(stepWithError({ gender: error })).toBe(1)
    expect(stepWithError({ termIds: error })).toBe(2)
  })

  it("starts with the first step when both are wrong", () => {
    expect(stepWithError({ termIds: error, email: error })).toBe(1)
  })
})
