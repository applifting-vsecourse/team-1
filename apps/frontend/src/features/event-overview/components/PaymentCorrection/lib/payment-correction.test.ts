import { describe, expect, it } from "vitest"

import {
  isCorrectionAmount,
  parseCorrectionAmount,
  recordedTermId,
} from "@/features/event-overview/components/PaymentCorrection/lib/payment-correction"

describe("parseCorrectionAmount", () => {
  it.each([
    ["1500", 1500],
    ["1 500", 1500],
    ["1500,00", 1500],
  ])("reads %s", (text, amount) => {
    expect(parseCorrectionAmount(text)).toBe(amount)
  })

  it.each(["", "abc", "1500,50", "-1", "1.5"])("refuses %j", (text) => {
    expect(isCorrectionAmount(parseCorrectionAmount(text))).toBe(false)
  })
})

describe("isCorrectionAmount", () => {
  it("takes a positive amount the API can store", () => {
    expect(isCorrectionAmount(0)).toBe(false)
    expect(isCorrectionAmount(1)).toBe(true)
    expect(isCorrectionAmount(2147483647)).toBe(true)
    expect(isCorrectionAmount(2147483648)).toBe(false)
  })
})

describe("recordedTermId", () => {
  const row = (termId: string) => ({ termId, amountCzk: 100 })

  it("is the term of a payment for one term", () => {
    expect(recordedTermId({ isSummary: false, rows: [row("t1")] })).toBe("t1")
  })

  it("is null for a payment of the whole application", () => {
    expect(recordedTermId({ isSummary: true, rows: [row("t1")] })).toBeNull()
    expect(recordedTermId({ isSummary: false, rows: [row("t1"), row("t2")] })).toBeNull()
  })
})
