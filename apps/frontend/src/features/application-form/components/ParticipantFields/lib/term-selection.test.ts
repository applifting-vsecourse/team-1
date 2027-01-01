import { describe, expect, it } from "vitest"

import {
  foldTerms,
  isTermInvalid,
} from "@/features/application-form/components/ParticipantFields/lib/term-selection"

const terms = ["a", "b", "c"].map((id) => ({
  id,
  name: id,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  priceCzk: 100,
}))
const fold = (isExpanded: boolean, attention: string[] = []) =>
  foldTerms({
    terms,
    visibleCount: 2,
    isExpanded,
    needsAttention: (id) => attention.includes(id),
  })

describe("foldTerms", () => {
  it("hides the terms past the limit until expanded", () => {
    expect(fold(false).shownTerms.map((term) => term.id)).toEqual(["a", "b"])
    expect(fold(true).shownTerms).toHaveLength(3)
  })

  it("stays open while a hidden term needs attention", () => {
    expect(fold(false, ["c"])).toMatchObject({ isForcedOpen: true, isFolded: false })
  })
})

describe("isTermInvalid", () => {
  it("marks every term, but a duplicate only its own", () => {
    expect(isTermInvalid({ invalid: true, error: { type: "too_small" } }, "a")).toBe(true)
    const duplicate = { invalid: true, error: { type: "duplicate", types: { termId: "b" } } }
    expect(isTermInvalid(duplicate, "a")).toBe(false)
    expect(isTermInvalid(duplicate, "b")).toBe(true)
  })
})
