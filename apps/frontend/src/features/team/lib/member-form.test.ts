import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import { createMemberSchema, memberDefaults, toMemberInput } from "@/features/team/lib/member-form"

const schema = createMemberSchema(i18n.getFixedT("en", "team"))
const valid = {
  name: " Jana Nováková ",
  function: "Leader",
  email: "",
  phone: "",
  gender: "FEMALE" as const,
  termIds: ["t1"],
}

describe("member form schema", () => {
  it("accepts a member with only the required fields and trims them", () => {
    const parsed = schema.parse(valid)
    expect(toMemberInput(parsed)).toEqual({ ...valid, name: "Jana Nováková" })
  })

  it("reports every missing required field", () => {
    const result = schema.safeParse({ ...memberDefaults(null) })
    const messages = result.error?.issues.map((issue) => issue.message)
    expect(messages).toEqual([
      "Enter the full name.",
      "Enter the function.",
      "Choose a gender.",
      "Choose at least one term.",
    ])
  })

  it("rejects an e-mail that is not one but lets an empty one through", () => {
    expect(schema.safeParse({ ...valid, email: "nope" }).success).toBe(false)
    expect(schema.safeParse({ ...valid, email: "a@b.cz" }).success).toBe(true)
  })
})
