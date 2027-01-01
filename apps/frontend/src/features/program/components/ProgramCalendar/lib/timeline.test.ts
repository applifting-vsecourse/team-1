import { describe, expect, it } from "vitest"

import { timelineLayout } from "./timeline"

const block = {
  id: "a",
  date: "2027-07-01",
  startTime: "09:30",
  endTime: "10:00",
  name: "Breakfast",
  place: null,
  description: null,
}

describe("timelineLayout", () => {
  const layout = timelineLayout(
    { startsOn: "2027-07-01", endsOn: "2027-07-02", blocks: [block] },
    false,
  )

  it("gives every day of the term a column and its own blocks", () => {
    expect(layout.days).toEqual(["2027-07-01", "2027-07-02"])
    expect(layout.dayLayouts.map(({ visible }) => visible.length)).toEqual([1, 0])
    expect(layout.daysMinWidth).toBe(240)
  })

  it("adds a row boundary where a block starts or ends between hours", () => {
    expect(layout.boundaries).toContain(9 * 60 + 30)
    expect(layout.line(layout.boundaries[0]!)).toBe(1)
    expect(layout.rows.split(") ")).toHaveLength(layout.boundaries.length - 1)
  })
})
