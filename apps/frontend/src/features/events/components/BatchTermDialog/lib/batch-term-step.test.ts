import { describe, expect, it } from "vitest"

import { batchTermSteps } from "./batch-term-step"

describe("batchTermSteps", () => {
  it.each([
    ["series", false, ["setup", "review"]],
    ["series", true, ["setup", "review", "launch"]],
    ["duplicate", false, ["setup"]],
    ["duplicate", true, ["setup", "launch"]],
    ["price", true, ["setup"]],
  ] as const)("%s, launch needed: %s", (kind, isLaunchNeeded, steps) => {
    expect(batchTermSteps(kind, isLaunchNeeded)).toEqual(steps)
  })
})
