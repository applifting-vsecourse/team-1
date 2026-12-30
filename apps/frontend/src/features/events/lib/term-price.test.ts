import { describe, expect, it } from "vitest"

import { MAX_TERM_PRICE_CZK, termPriceError } from "./term-price"

describe("termPriceError", () => {
  it("accepts zero and the exact limit", () => {
    expect(termPriceError("0")).toBeNull()
    expect(termPriceError(String(MAX_TERM_PRICE_CZK))).toBeNull()
  })

  it("refuses a price over the limit", () => {
    expect(termPriceError(String(MAX_TERM_PRICE_CZK + 1))).toBe("terms.batch.priceTooHigh")
  })

  it("requires a whole non-negative number", () => {
    for (const price of ["", "-5", "12.5", "1e3", "abc"]) {
      expect(termPriceError(price)).toBe("terms.form.priceRequired")
    }
  })
})
