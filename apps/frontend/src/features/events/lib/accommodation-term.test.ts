import { describe, expect, it } from "vitest"

import { pickAccommodationTerm, type AccommodationTerm } from "./accommodation-term"

const term = (id: string, endsOn: string): AccommodationTerm => ({
  id,
  name: null,
  startsOn: "2027-07-01",
  endsOn,
  roomMode: "SHARED",
  roomCount: 1,
  byGender: null,
})
const ended = term("ended", "2027-07-05")
const upcoming = term("upcoming", "2027-07-20")

describe("pickAccommodationTerm", () => {
  it("takes the term from the link, otherwise the first one", () => {
    expect(pickAccommodationTerm([ended, upcoming], "upcoming", undefined).selected).toBe(upcoming)
    expect(pickAccommodationTerm([ended, upcoming], "unknown", undefined).selected).toBe(ended)
  })

  it("offers only the terms that have not ended on the given day", () => {
    expect(pickAccommodationTerm([ended, upcoming], "ended", "2027-07-10")).toEqual({
      selectedTerm: ended,
      selectableTerms: [upcoming],
      selected: upcoming,
    })
    expect(pickAccommodationTerm([ended], "ended", "2027-07-10").selected).toBeUndefined()
  })
})
