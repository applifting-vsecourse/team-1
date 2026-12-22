import {
  CatalogEvent,
  offeredTerms,
  organizationsOf,
  summarizeTerms,
  toCatalogEvent,
} from "@/modules/applications/domain/public-catalog"

describe("toCatalogEvent", () => {
  it.each([
    { registrationPaused: false, isOpenForApplications: true },
    { registrationPaused: true, isOpenForApplications: false },
  ])(
    "keeps the card and link when registrationPaused=$registrationPaused",
    ({ registrationPaused, isOpenForApplications }) => {
      const card = {
        publicToken: "token",
        name: "Akce",
        organizationId: "org",
        organizationName: "Klub",
        location: null,
        terms: [{ name: null, startsOn: "2027-07-01", endsOn: "2027-07-07" }],
        termCount: 1,
        fromPriceCzk: 1500,
        hasPhoto: false,
      }
      expect(toCatalogEvent({ ...card, registrationPaused })).toEqual({
        ...card,
        isOpenForApplications,
      })
    },
  )
})

describe("offeredTerms", () => {
  it("drops terms that start today or earlier (D-271)", () => {
    const term = (startsOn: string) => ({
      startsOn: new Date(startsOn),
      endsOn: new Date("2027-07-31"),
    })
    const later = term("2027-07-02")

    expect(
      offeredTerms([term("2027-06-30"), term("2027-07-01"), later], new Date("2027-07-01")),
    ).toEqual([later])
  })
})

describe("summarizeTerms", () => {
  it("counts the terms and takes the lowest price", () => {
    expect(summarizeTerms([{ priceCzk: 4900 }, { priceCzk: 4500 }])).toEqual({
      termCount: 2,
      fromPriceCzk: 4500,
    })
  })

  it("has no price for an event without a term", () => {
    expect(summarizeTerms([])).toEqual({ termCount: 0, fromPriceCzk: null })
  })
})

describe("organizationsOf", () => {
  const event = (organizationId: string, organizationName: string): CatalogEvent => ({
    publicToken: `${organizationId}-${organizationName}`,
    name: "Akce",
    organizationId,
    organizationName,
    location: null,
    terms: [],
    termCount: 0,
    fromPriceCzk: null,
    isOpenForApplications: false,
    hasPhoto: false,
  })

  it("lists each organization once, by name", () => {
    expect(organizationsOf([event("b", "Zima"), event("a", "Alpine"), event("b", "Zima")])).toEqual(
      [
        { id: "a", name: "Alpine" },
        { id: "b", name: "Zima" },
      ],
    )
  })
})
