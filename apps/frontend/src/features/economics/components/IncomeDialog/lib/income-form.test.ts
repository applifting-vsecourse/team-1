import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import { incomeDefaults, incomeSchema } from "./income-form"

describe("income form", () => {
  const schema = incomeSchema(i18n.getFixedT("en", "economics"), "en")

  it("asks for a name and a positive amount", () => {
    const values = { name: "Grant", amount: "500", date: "2027-07-01" }
    expect(schema.safeParse(values).success).toBe(true)
    expect(schema.safeParse({ ...values, name: " " }).success).toBe(false)
    expect(schema.safeParse({ ...values, amount: "0" }).success).toBe(false)
  })

  it("keeps the values of an edited income", () => {
    const income = {
      id: "i",
      name: "Grant",
      amount: 500,
      date: "2027-07-01",
      kind: "OTHER" as const,
      application: null,
    }
    expect(incomeDefaults(income, "en")).toEqual({
      name: "Grant",
      amount: "500",
      date: "2027-07-01",
    })
  })
})
