import { describe, expect, it, vi } from "vitest"
import type { z } from "zod"

import {
  contactEmailSchema,
  createParticipantSchema,
  genderSchema,
  latestBirthDate,
  phoneSchema,
  type ParticipantMessages,
} from "@/lib/participant-schema"

const messages: ParticipantMessages = {
  firstNameRequired: "first name",
  lastNameRequired: "last name",
  birthDateInvalid: "birth date",
  dateFormat: "date format",
  pronounsTooLong: "pronouns",
  accommodationRequestTooLong: "note",
}
const today = new Date(2027, 5, 15, 10)
const schema = createParticipantSchema(messages, today)

const participant = {
  firstName: "Anna",
  lastName: "Nováková",
  birthDate: "17. 5. 2010",
  pronouns: "",
  individualAccommodation: false,
  accommodationRequest: "",
}

const messagesFor = (target: z.ZodType, input: unknown) => {
  const result = target.safeParse(input)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe("participant schema", () => {
  it("trims the names, sends the date of birth as ISO and an empty pronoun as none", () => {
    expect(
      schema.parse({ ...participant, firstName: " Anna ", lastName: " Nováková ", pronouns: " " }),
    ).toEqual({
      firstName: "Anna",
      lastName: "Nováková",
      birthDate: "2010-05-17",
      pronouns: undefined,
      individualAccommodation: false,
      accommodationRequest: "",
    })
  })

  it("requires the first and last name", () => {
    expect(messagesFor(schema, { ...participant, firstName: " ", lastName: "" })).toEqual([
      "first name",
      "last name",
    ])
  })

  it("accepts an ISO date of birth as the date field passes it on", () => {
    expect(schema.parse({ ...participant, birthDate: "2010-05-17" }).birthDate).toBe("2010-05-17")
  })

  it.each([
    ["", "birth date"],
    ["31. 2. 2010", "date format"],
    ["17. 5.", "date format"],
    ["31. 12. 1899", "birth date"],
    ["16. 6. 2027", "birth date"],
  ])("rejects the date of birth %j", (birthDate, message) => {
    expect(messagesFor(schema, { ...participant, birthDate })).toEqual([message])
  })

  it("ends the possible days of birth where the server does, at today's UTC day", () => {
    expect(latestBirthDate(new Date("2027-06-15T23:30:00Z"))).toBe("2027-06-15")
    expect(latestBirthDate(new Date("2027-06-15T23:30:00-02:00"))).toBe("2027-06-16")
  })

  it("checks the date of birth against the day of the validation, not of the schema", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    try {
      vi.setSystemTime(new Date("2027-06-15T23:30:00Z"))
      const openOverMidnight = createParticipantSchema(messages)
      const born = { ...participant, birthDate: "16. 6. 2027" }
      expect(openOverMidnight.safeParse(born).success).toBe(false)
      vi.setSystemTime(new Date("2027-06-16T00:30:00Z"))
      expect(openOverMidnight.safeParse(born).success).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it("accepts the first and the last possible day of birth", () => {
    expect(schema.safeParse({ ...participant, birthDate: "1. 1. 1900" }).success).toBe(true)
    expect(schema.safeParse({ ...participant, birthDate: "15. 6. 2027" }).success).toBe(true)
  })

  it("falls back to the invalid-date message when a form has no format message", () => {
    const withoutFormat = createParticipantSchema({ ...messages, dateFormat: undefined }, today)
    expect(messagesFor(withoutFormat, { ...participant, birthDate: "abc" })).toEqual(["birth date"])
  })

  it("limits the pronouns to 100 characters", () => {
    expect(messagesFor(schema, { ...participant, pronouns: "x".repeat(101) })).toEqual(["pronouns"])
    expect(schema.parse({ ...participant, pronouns: " she/her " }).pronouns).toBe("she/her")
  })

  it("limits the note to 2,000 characters only while individual accommodation is asked for", () => {
    const individual = { ...participant, individualAccommodation: true }
    expect(
      schema.safeParse({ ...individual, accommodationRequest: "x".repeat(2000) }).success,
    ).toBe(true)
    expect(messagesFor(schema, { ...individual, accommodationRequest: "x".repeat(2001) })).toEqual([
      "note",
    ])
    expect(
      schema.safeParse({ ...participant, accommodationRequest: "x".repeat(2001) }).success,
    ).toBe(true)
  })

  it("reports a too long note together with the errors of other fields", () => {
    expect(
      messagesFor(schema, {
        ...participant,
        firstName: "",
        individualAccommodation: true,
        accommodationRequest: "x".repeat(2001),
      }),
    ).toEqual(["first name", "note"])
  })

  it("keeps the note rule in a form that extends the schema", () => {
    const extended = schema.safeExtend({ gender: genderSchema("gender") })
    expect(
      messagesFor(extended, {
        ...participant,
        individualAccommodation: true,
        accommodationRequest: "x".repeat(2001),
      }),
    ).toEqual(["gender", "note"])
  })
})

describe("gender, phone and contact e-mail", () => {
  it("requires Woman or Man", () => {
    expect(genderSchema("gender").safeParse("FEMALE").success).toBe(true)
    expect(messagesFor(genderSchema("gender"), undefined)).toEqual(["gender"])
    expect(messagesFor(genderSchema("gender"), "")).toEqual(["gender"])
  })

  it.each(["", "   ", "( ) - ( )", "+420 777 123 456", " +420 (777) 123-456 "])(
    "accepts the optional phone %j",
    (phone) => {
      expect(phoneSchema("phone").safeParse(phone).success).toBe(true)
    },
  )

  it.each(["abc", "123 456", "+420 777 abc", "123454623123121221212121212112"])(
    "rejects the phone %j",
    (phone) => {
      expect(messagesFor(phoneSchema("phone"), phone)).toEqual(["phone"])
    },
  )

  it("trims the contact e-mail and checks it as the server does", () => {
    expect(contactEmailSchema("email").parse(" anna@example.com ")).toBe("anna@example.com")
    for (const email of ["", "anna@", "anna@example", "a b@example.com"]) {
      expect(messagesFor(contactEmailSchema("email"), email)).toEqual(["email"])
    }
  })
})
