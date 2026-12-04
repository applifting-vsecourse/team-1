import { describe, expect, it } from "vitest"

import { cn } from "./utils"

describe("cn", () => {
  it.each([
    ["h-9 w-auto", "size-control", "size-control"],
    ["h-9", "h-control", "h-control"],
    ["min-h-9", "min-h-control", "min-h-control"],
    ["pl-3", "pl-control", "pl-control"],
    ["h-9", "h-band", "h-band"],
    ["pb-6", "pb-band-clearance-mobile", "pb-band-clearance-mobile"],
    ["p-6 pr-12", "pr-dialog-close", "p-6 pr-dialog-close"],
    ["max-w-lg", "max-w-form", "max-w-form"],
    ["max-w-lg", "max-w-reading", "max-w-reading"],
  ])("lets the token in %s %s win", (base, token, merged) => {
    expect(cn(base, token)).toBe(merged)
  })
})
