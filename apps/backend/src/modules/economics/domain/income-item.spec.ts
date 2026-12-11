import { checkIncomeItem, checkIncomeItemChange } from "./income-item"

const valid = { name: "Municipal grant", amount: 20_000, date: "2026-11-15" }

describe("checkIncomeItem", () => {
  it("takes the input with the name trimmed", () => {
    expect(checkIncomeItem({ ...valid, name: "  Municipal grant " })).toEqual({
      income: { name: "Municipal grant", amount: 20_000, date: new Date("2026-11-15T00:00:00Z") },
    })
  })

  it.each([
    [{ name: undefined }, "INCOME_ITEM_NAME_REQUIRED"],
    [{ name: "   " }, "INCOME_ITEM_NAME_REQUIRED"],
    [{ name: "a".repeat(201) }, "VALIDATION_FAILED"],
    [{ amount: undefined }, "INCOME_ITEM_AMOUNT_INVALID"],
    [{ amount: 0 }, "INCOME_ITEM_AMOUNT_INVALID"],
    [{ amount: -1 }, "INCOME_ITEM_AMOUNT_INVALID"],
    [{ amount: 1.5 }, "INCOME_ITEM_AMOUNT_INVALID"],
    [{ amount: "100" }, "INCOME_ITEM_AMOUNT_INVALID"],
    [{ amount: 100_000_001 }, "INCOME_ITEM_AMOUNT_TOO_HIGH"],
    [{ date: undefined }, "INCOME_ITEM_DATE_INVALID"],
    [{ date: "2026-02-31" }, "INCOME_ITEM_DATE_INVALID"],
  ])("refuses %o", (change, error) => {
    expect(checkIncomeItem({ ...valid, ...change })).toEqual({ error })
  })

  it("takes the highest amount and a day in the future", () => {
    expect(checkIncomeItem({ ...valid, amount: 100_000_000, date: "2099-01-01" })).toHaveProperty(
      "income",
    )
  })
})

describe("checkIncomeItemChange", () => {
  it("leaves a cancellation fee to its application", () => {
    expect(checkIncomeItemChange({ kind: "CANCELLATION_FEE" })).toBe("INCOME_ITEM_CANCELLATION_FEE")
    expect(checkIncomeItemChange({ kind: "OTHER" })).toBeNull()
  })
})
