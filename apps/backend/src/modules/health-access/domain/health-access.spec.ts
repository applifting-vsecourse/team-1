import {
  hasMealRestriction,
  mealsWrite,
  summaryActionKind,
} from "@/modules/health-access/domain/health-access"

const none = { optionIds: [], allergies: null, specialRequest: null, noRestrictions: false }

describe("hasMealRestriction", () => {
  it("is a ticked option, allergies or a request; 'no restriction' shows nothing", () => {
    expect(hasMealRestriction(none)).toBe(false)
    expect(hasMealRestriction({ ...none, optionIds: ["veg"] })).toBe(true)
    expect(hasMealRestriction({ ...none, allergies: "Milk" })).toBe(true)
    expect(hasMealRestriction({ ...none, specialRequest: "Early" })).toBe(true)
    const confirmed = { ...none, noRestrictions: true }
    expect(hasMealRestriction(confirmed)).toBe(false)
  })
})

describe("mealsWrite", () => {
  it("is entered by the first answer, changed by a later one, nothing without a difference", () => {
    expect(mealsWrite(none, { ...none, allergies: "Milk" })).toBe("ENTERED")
    expect(mealsWrite(none, { ...none, noRestrictions: true })).toBe("ENTERED")
    expect(mealsWrite({ ...none, allergies: "Milk" }, { ...none, allergies: "Nuts" })).toBe(
      "CHANGED",
    )
    expect(mealsWrite({ ...none, noRestrictions: true }, { ...none, allergies: "Milk" })).toBe(
      "CHANGED",
    )
    expect(mealsWrite({ ...none, allergies: "Milk" }, { ...none, allergies: "Milk" })).toBeNull()
  })

  it("does not tell an order of the ticked options from a change", () => {
    expect(
      mealsWrite({ ...none, optionIds: ["a", "b"] }, { ...none, optionIds: ["b", "a"] }),
    ).toBeNull()
  })

  it("carries no text of the restrictions: the result is only a kind", () => {
    expect(["ENTERED", "CHANGED", null]).toContain(
      mealsWrite(none, { ...none, allergies: "Secret" }),
    )
  })
})

describe("mealsWrite for a member of the organizing team", () => {
  // A member has options and allergies only: no request and no "no restriction" answer.
  const member = (over: { optionIds?: string[]; allergies?: string | null }) => ({
    optionIds: [],
    allergies: null,
    specialRequest: null,
    noRestrictions: false,
    ...over,
  })

  it("is entered by the first restriction, changed by a later one, cleared restrictions are a change", () => {
    expect(mealsWrite(member({}), member({ allergies: "Milk" }))).toBe("ENTERED")
    expect(mealsWrite(member({ allergies: "Milk" }), member({ optionIds: ["veg"] }))).toBe(
      "CHANGED",
    )
    expect(mealsWrite(member({ allergies: "Milk" }), member({}))).toBe("CHANGED")
    expect(mealsWrite(member({}), member({}))).toBeNull()
  })
})

describe("summaryActionKind", () => {
  it("maps what the client reports to the kind of the record", () => {
    expect(summaryActionKind("PRINT")).toBe("PRINTED")
    expect(summaryActionKind("EXPORT")).toBe("EXPORTED")
  })
})
