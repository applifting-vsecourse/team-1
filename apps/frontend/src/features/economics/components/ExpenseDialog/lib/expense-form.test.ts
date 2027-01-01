import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import { expenseDefaults, expenseSchema } from "./expense-form"

describe("expense form", () => {
  const schema = expenseSchema(i18n.getFixedT("en", "economics"), "en")

  it("asks for a positive amount and a date, the description is optional", () => {
    const values = { amount: "500", date: "2027-07-01", description: "", fromReserve: false }
    expect(schema.safeParse(values).success).toBe(true)
    expect(schema.safeParse({ ...values, amount: "0" }).success).toBe(false)
    expect(schema.safeParse({ ...values, date: "" }).success).toBe(false)
  })

  it("starts a new expense empty with a date", () => {
    expect(expenseDefaults(undefined, "en")).toMatchObject({
      amount: "",
      description: "",
      fromReserve: false,
    })
  })

  it("ticks the reserve only for a new expense opened from it", () => {
    const expense = {
      id: "e1",
      amount: 500,
      date: "2027-07-01",
      description: null,
      receipts: [],
      version: "1",
    }
    expect(expenseDefaults(undefined, "en", true).fromReserve).toBe(true)
    expect(expenseDefaults(expense, "en", true).fromReserve).toBe(false)
    expect(expenseDefaults({ ...expense, fromReserve: true }, "en").fromReserve).toBe(true)
  })
})
