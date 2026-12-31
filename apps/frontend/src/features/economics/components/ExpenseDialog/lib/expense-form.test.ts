import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import { expenseDefaults, expenseSchema } from "./expense-form"

describe("expense form", () => {
  const schema = expenseSchema(i18n.getFixedT("en", "economics"), "en")

  it("asks for a positive amount and a date, the description is optional", () => {
    const values = { amount: "500", date: "2027-07-01", description: "" }
    expect(schema.safeParse(values).success).toBe(true)
    expect(schema.safeParse({ ...values, amount: "0" }).success).toBe(false)
    expect(schema.safeParse({ ...values, date: "" }).success).toBe(false)
  })

  it("starts a new expense empty with a date", () => {
    expect(expenseDefaults(undefined, "en")).toMatchObject({ amount: "", description: "" })
  })
})
