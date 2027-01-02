import { describe, expect, it } from "vitest"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import {
  bedFigures,
  manualApplicationSummary,
  manualFieldA11y,
  termsOverCapacity,
  toManualApplicationInput,
  waitlistedIn,
  type ManualApplicationValues,
} from "@/features/event-overview/lib/manual-application"

const term = (id: string, priceCzk = 1000) => ({
  id,
  name: null,
  startsOn: "2027-07-01",
  endsOn: "2027-07-07",
  priceCzk,
})
const figures = (free: number) => ({ capacity: 10, confirmed: 10 - free, free, waitlisted: 0 })
const shared: TermOccupancy = {
  ...term("shared"),
  ...figures(0),
  roomMode: "SHARED",
  roomCount: 1,
  byGender: null,
}
const gendered: TermOccupancy = {
  ...term("gendered"),
  ...figures(3),
  roomMode: "GENDERED",
  roomCount: 2,
  byGender: { FEMALE: figures(0), MALE: figures(3) },
}
const occupancy = [shared, gendered]
const values: ManualApplicationValues = {
  firstName: "Eva",
  lastName: "Nováková",
  pronouns: "",
  birthDate: "2000-05-15",
  gender: "FEMALE",
  individualAccommodation: false,
  accommodationRequest: "a note left from before",
  email: "eva@example.com",
  phone: "",
  consent: true,
  statuses: { b: "WAITLISTED", a: "CONFIRMED", c: undefined },
}

describe("toManualApplicationInput", () => {
  it("sends the chosen terms in the order of the event and no note without the request", () => {
    const input = toManualApplicationInput(values, [term("a"), term("b"), term("c")])
    expect(input.terms).toEqual([
      { termId: "a", status: "CONFIRMED" },
      { termId: "b", status: "WAITLISTED" },
    ])
    expect(input).not.toHaveProperty("accommodationRequest")
    expect(input).not.toHaveProperty("pronouns")
  })

  it("sends an empty note of a request as null", () => {
    const input = toManualApplicationInput(
      { ...values, individualAccommodation: true, accommodationRequest: "  " },
      [term("a")],
    )
    expect(input).toMatchObject({ individualAccommodation: true, accommodationRequest: null })
  })
})

describe("bedFigures", () => {
  it("reads the beds of the gender, or all beds of a shared term", () => {
    expect(bedFigures(occupancy, "gendered", "MALE")?.free).toBe(3)
    expect(bedFigures(occupancy, "shared", "MALE")?.free).toBe(0)
  })

  it("knows nothing without a gender or an unknown term", () => {
    expect(bedFigures(occupancy, "shared", undefined)).toBeNull()
    expect(bedFigures(occupancy, "x", "MALE")).toBeNull()
  })
})

describe("termsOverCapacity", () => {
  const terms = [term("shared"), term("gendered")]

  it("names only confirmed terms without a free bed", () => {
    const statuses = { shared: "WAITLISTED", gendered: "CONFIRMED" } as const
    expect(termsOverCapacity(terms, statuses, "FEMALE", occupancy)).toEqual([terms[1]])
    expect(termsOverCapacity(terms, statuses, "MALE", occupancy)).toEqual([])
  })
})

describe("waitlistedIn", () => {
  it("waitlists only the given terms", () => {
    expect(waitlistedIn([term("a")], { a: "CONFIRMED", b: "CONFIRMED" })).toEqual({
      a: "WAITLISTED",
      b: "CONFIRMED",
    })
  })
})

describe("manualApplicationSummary", () => {
  it("counts the price of confirmed terms only", () => {
    const { chosen, totalCzk } = manualApplicationSummary(
      [term("a", 4900), term("b", 5600), term("c", 100)],
      { a: "CONFIRMED", b: "WAITLISTED" },
    )
    expect(chosen.map(({ dueCzk }) => dueCzk)).toEqual([4900, 0])
    expect(totalCzk).toBe(4900)
  })
})

describe("manualFieldA11y", () => {
  it("points an invalid field at its message", () => {
    const errors = { firstName: { type: "custom" } }
    expect(manualFieldA11y(errors, "firstName")["aria-describedby"]).toBe("manual-first-name-error")
    expect(manualFieldA11y(errors, "firstName", "terms")["aria-describedby"]).toBe(
      "manual-terms-error",
    )
    expect(manualFieldA11y(errors, "email")["aria-invalid"]).toBeUndefined()
  })
})
