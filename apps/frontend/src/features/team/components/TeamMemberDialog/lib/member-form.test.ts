import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import {
  createMemberSchema,
  memberDefaults,
  toMemberInput,
} from "@/features/team/components/TeamMemberDialog/lib/member-form"

const schema = createMemberSchema(i18n.getFixedT("en", "team"))
const valid = {
  name: " Jana Nováková ",
  function: "Leader",
  email: "jana@example.cz",
  phone: "",
  gender: "FEMALE" as const,
  termIds: ["t1"],
  mealOptionIds: [],
  allergies: "",
}

describe("member defaults", () => {
  it("leaves out the terms the form no longer offers", () => {
    const member = {
      id: "m1",
      name: "Jana",
      function: "Medic",
      email: null,
      phone: "1",
      gender: "FEMALE" as const,
      hasMealRestriction: false,
      terms: [
        { termId: "t1", roomName: null },
        { termId: "cancelled", roomName: null },
      ],
    }
    expect(memberDefaults(member, new Set(["t1"])).termIds).toEqual(["t1"])
  })

  it("takes the meal restrictions from what the dialog read, not from the list", () => {
    const member = {
      id: "m1",
      name: "Jana",
      function: "Medic",
      email: null,
      phone: "1",
      gender: "FEMALE" as const,
      hasMealRestriction: true,
      terms: [],
    }
    const defaults = memberDefaults(member, undefined, {
      mealOptionIds: ["o1"],
      allergies: "nuts",
      version: "v1",
    })
    expect(defaults.mealOptionIds).toEqual(["o1"])
    expect(defaults.allergies).toBe("nuts")
    expect(memberDefaults(member).allergies).toBe("")
  })
})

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
      "Enter at least one contact: e-mail or phone.",
    ])
  })

  it("rejects an e-mail that is not one", () => {
    expect(schema.safeParse({ ...valid, email: "nope" }).success).toBe(false)
    expect(schema.safeParse({ ...valid, email: "a@b.cz" }).success).toBe(true)
  })

  it("needs at least one contact, an e-mail or a phone", () => {
    const none = schema.safeParse({ ...valid, email: "", phone: "" })
    expect(none.error?.issues.map((issue) => issue.message)).toEqual([
      "Enter at least one contact: e-mail or phone.",
    ])
    expect(schema.safeParse({ ...valid, email: "", phone: "+420 777 123 456" }).success).toBe(true)
  })
})
