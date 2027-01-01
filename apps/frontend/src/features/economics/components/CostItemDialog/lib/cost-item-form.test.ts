import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import { costItemDefaults, costItemSchema } from "./cost-item-form"

const values = {
  name: "Food",
  categoryId: "c",
  calculation: "FIXED" as const,
  amount: "1 200",
  quantity: "",
}

describe("cost item form", () => {
  const t = i18n.getFixedT("en", "economics")

  it("checks the quantity only for price × quantity", () => {
    expect(costItemSchema("FIXED", t, "en").safeParse(values).success).toBe(true)
    expect(costItemSchema("PER_COUNT", t, "en").safeParse(values).success).toBe(false)
  })

  it("starts a new item empty and fixed", () => {
    expect(costItemDefaults(undefined, "en")).toEqual({
      name: "",
      categoryId: "",
      calculation: "FIXED",
      amount: "",
      quantity: "",
    })
  })
})
