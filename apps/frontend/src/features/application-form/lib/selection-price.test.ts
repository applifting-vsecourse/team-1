import { describe, expect, it } from "vitest"

import type { PublicTerm } from "@/features/application-form/api/publicEvent"
import {
  priceOfSelection,
  priceRows,
  summarizeSelection,
  totalPrice,
} from "@/features/application-form/lib/selection-price"

const terms: PublicTerm[] = [
  { id: "a", name: "1", startsOn: "2027-07-12", endsOn: "2027-07-18", priceCzk: 6900 },
  { id: "b", name: "2", startsOn: "2027-07-19", endsOn: "2027-07-25", priceCzk: 7200 },
  { id: "c", name: "3", startsOn: "2027-08-02", endsOn: "2027-08-08", priceCzk: 7400 },
]

describe("priceOfSelection", () => {
  it("sums the ticked terms only", () => {
    expect(priceOfSelection(terms, ["a", "b"])).toEqual({ priceCzk: 14100 })
  })

  it("is zero without a selection and ignores unknown ids", () => {
    expect(priceOfSelection(terms, [])).toEqual({ priceCzk: 0 })
    expect(priceOfSelection(terms, ["x"])).toEqual({ priceCzk: 0 })
  })
})

describe("priceRows", () => {
  it("lists each ticked term per participant in the order of the event", () => {
    expect(
      priceRows(terms, [
        { label: "Adam", termIds: ["c", "a"] },
        { label: "Jana", termIds: ["b"] },
      ]).map(({ term, participant, priceCzk }) => [term?.id, participant, priceCzk]),
    ).toEqual([
      ["a", "Adam", 6900],
      ["c", "Adam", 7400],
      ["b", "Jana", 7200],
    ])
  })

  it("keeps a participant without a term as one row at zero", () => {
    expect(priceRows(terms, [{ label: "Participant 1", termIds: [] }])).toEqual([
      { key: "0", term: null, participant: "Participant 1", priceCzk: 0 },
    ])
  })
})

describe("totalPrice", () => {
  it("adds up all participants", () => {
    expect(totalPrice([{ priceCzk: 14100 }, { priceCzk: 7200 }])).toBe(21300)
  })
})

describe("summarizeSelection", () => {
  it("labels participants by name or number and totals their terms", () => {
    const { rows, totalCzk } = summarizeSelection(
      terms,
      [{ firstName: "Adam", lastName: "", termIds: ["a"] }, { termIds: ["b"] }],
      (number) => `Participant ${number}`,
    )
    expect(rows.map((row) => row.participant)).toEqual(["Adam", "Participant 2"])
    expect(totalCzk).toBe(14100)
  })
})
