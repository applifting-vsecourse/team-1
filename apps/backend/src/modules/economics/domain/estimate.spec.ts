import { estimate } from "./estimate"

const room = { capacity: 4, extraBeds: 1, gender: "FEMALE" as const }
const terms = [
  { priceCzk: 4800, rooms: [room] },
  { priceCzk: 5001, rooms: [room, room] },
]

describe("estimate", () => {
  it("averages the amounts due of confirmed and archived applications in terms (D-216)", () => {
    expect(
      estimate(
        [
          { status: "CONFIRMED", priceCzk: 5000, payments: [] },
          { status: "ARCHIVED", priceCzk: 5400, payments: [] },
          { status: "WAITLISTED", priceCzk: 100, payments: [] },
          { status: "CANCELLED", priceCzk: 100, payments: [] },
        ],
        terms,
      ),
    ).toEqual({ averagePrice: 5200, priceSource: "PARTICIPATIONS", capacity: 15 })
  })

  it("without them averages the term prices, in whole CZK", () => {
    expect(estimate([], terms)).toEqual({
      averagePrice: 4901,
      priceSource: "TERMS",
      capacity: 15,
    })
  })

  it("has no price without a term", () => {
    expect(estimate([], [])).toEqual({ averagePrice: null, priceSource: "TERMS", capacity: 0 })
  })
})
