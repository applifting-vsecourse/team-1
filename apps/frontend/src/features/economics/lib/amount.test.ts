import { describe, expect, it } from "vitest"

import { groupAmount, parseAmount } from "@/features/economics/lib/amount"

describe("parseAmount", () => {
  it.each([
    ["0", 0],
    ["45000", 45_000],
    ["180 000", 180_000],
    ["180\u00a0000", 180_000],
  ])("reads %j", (text, amount) => {
    expect(parseAmount(text, "cs")).toBe(amount)
  })

  it("takes the English thousands separator only in English", () => {
    expect(parseAmount("180,000", "en")).toBe(180_000)
    expect(parseAmount("1,500", "cs")).toBeNull()
    expect(parseAmount("10,5", "en")).toBeNull()
  })

  it.each(["", "  ", "-1", "10.5", "1e3", "abc"])("refuses %j", (text) => {
    expect(parseAmount(text, "cs")).toBeNull()
  })

  it("separates thousands of a valid amount and leaves the rest as typed", () => {
    expect(groupAmount("180000", "cs")).toBe("180\u00a0000")
    expect(groupAmount("180000", "en")).toBe("180,000")
    expect(groupAmount("-5", "cs")).toBe("-5")
    expect(groupAmount("100000001", "en")).toBe("100,000,001")
    expect(groupAmount("99999999999999999999", "en")).toBe("99999999999999999999")
  })
})
