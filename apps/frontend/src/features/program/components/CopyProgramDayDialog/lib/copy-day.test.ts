import { describe, expect, it } from "vitest"

import { countOverlapsAmong, countOverlapsWithExisting, targetDays, targetTerms } from "./copy-day"

const block = (id: string, startTime: string, endTime: string) => ({
  id,
  date: "2027-07-01",
  startTime,
  endTime,
  name: id,
  place: null,
  description: null,
})

const term = (termId: string, startsOn: string, endsOn: string) => ({
  termId,
  termName: null,
  startsOn,
  endsOn,
  blocks: [],
})

const source = { termId: "one-day", date: "2027-07-01" }

describe("copy day", () => {
  it("offers the source term only when it has another day", () => {
    const terms = [
      term("one-day", "2027-07-01", "2027-07-01"),
      term("other", "2027-08-01", "2027-08-01"),
    ]
    expect(targetTerms(terms, source).map(({ termId }) => termId)).toEqual(["other"])
  })

  it("leaves the copied day out of its own term", () => {
    const own = term("one-day", "2027-07-01", "2027-07-02")
    expect(targetDays(own, source)).toEqual(["2027-07-02"])
  })

  it("counts the blocks that would overlap", () => {
    const copied = [block("a", "09:00", "10:00"), block("b", "09:30", "11:00")]
    expect(countOverlapsWithExisting(copied, [block("c", "10:30", "12:00")], "2027-07-01")).toBe(1)
    expect(countOverlapsAmong(copied)).toBe(1)
  })
})
