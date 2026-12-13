import { describe, expect, it } from "vitest"

import {
  calendarLanes,
  hourRange,
  overlapping,
  placeBlocks,
  toMinutes,
  trackedOverlaps,
} from "@/features/program/lib/calendar"

const block = (id: string, startTime: string, endTime: string) => ({ id, startTime, endTime })

describe("program calendar", () => {
  it("converts a time to minutes", () => {
    expect(toMinutes("09:30")).toBe(570)
  })

  it("shows 7:00–18:00, from an earlier start and to midnight when a block ends after 18:00", () => {
    expect(hourRange([block("a", "09:00", "18:00")])).toEqual({ from: 7, to: 18 })
    expect(hourRange([block("a", "05:30", "10:00")])).toEqual({ from: 5, to: 18 })
    expect(hourRange([block("b", "17:00", "18:30")])).toEqual({ from: 7, to: 24 })
  })

  it("shows the entire day when creating blocks, even when the program is empty", () => {
    expect(hourRange([], true)).toEqual({ from: 0, to: 24 })
    expect(hourRange([block("a", "09:00", "18:00")], true)).toEqual({ from: 0, to: 24 })
  })

  it("finds blocks of the same day that overlap a time, not those that only touch it", () => {
    const blocks = [
      { ...block("a", "09:00", "10:00"), date: "2027-07-12" },
      { ...block("b", "10:00", "11:00"), date: "2027-07-12" },
      { ...block("c", "09:30", "10:30"), date: "2027-07-13" },
    ]
    const candidate = { date: "2027-07-12", startTime: "09:30", endTime: "10:00" }
    expect(overlapping(blocks, candidate).map((item) => item.id)).toEqual(["a"])
    expect(overlapping(blocks, candidate, "a")).toEqual([])
  })

  it("gives blocks that do not overlap the full width", () => {
    const placed = placeBlocks([block("a", "09:00", "10:00"), block("b", "10:00", "11:00")])
    expect(placed.map((item) => [item.block.id, item.column, item.columns])).toEqual([
      ["a", 0, 1],
      ["b", 0, 1],
    ])
  })

  it("puts overlapping blocks side by side and reuses a free column", () => {
    const placed = placeBlocks([
      block("a", "09:00", "11:00"),
      block("b", "10:00", "10:30"),
      block("c", "10:30", "12:00"),
      block("d", "13:00", "14:00"),
    ])
    expect(placed.map((item) => [item.block.id, item.column, item.columns])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 1, 2],
      ["d", 0, 1],
    ])
  })

  it("keeps two lanes and returns distinct overflow groups with all concurrent blocks", () => {
    const lanes = calendarLanes([
      block("a", "09:00", "12:00"),
      block("b", "09:00", "11:30"),
      block("c", "09:30", "10:00"),
      block("d", "09:40", "10:30"),
      block("e", "10:30", "11:00"),
      block("f", "12:00", "13:00"),
    ])
    expect(lanes.visible.map(({ block }) => block.id)).toEqual(["b", "a", "f"])
    expect(
      lanes.overflow.map(({ hidden, blocks }) => ({
        hidden: hidden.map(({ id }) => id),
        all: blocks.map(({ id }) => id),
      })),
    ).toEqual([
      { hidden: ["c", "d"], all: ["b", "a", "c", "d"] },
      { hidden: ["e"], all: ["b", "a", "e"] },
    ])
  })

  it("recomputes the overlaps of the tracked blocks from the current blocks", () => {
    const block = (id: string, name: string, startTime: string, endTime: string, date = "d1") => ({
      id,
      date,
      name,
      startTime,
      endTime,
    })
    const tracked = new Set(["a"])
    const a = block("a", "Dílny", "10:00", "11:00")
    const hry = block("b", "Hry", "10:30", "12:00")
    expect(trackedOverlaps([a, hry], tracked)).toEqual([
      { date: "d1", first: "Dílny", second: "Hry" },
    ])
    // Renaming does not hide an overlap that is still there.
    expect(trackedOverlaps([a, { ...hry, name: "Soutěž" }], tracked)).toEqual([
      { date: "d1", first: "Dílny", second: "Soutěž" },
    ])
    expect(trackedOverlaps([a], tracked)).toEqual([])
    expect(trackedOverlaps([a, { ...hry, startTime: "11:00" }], tracked)).toEqual([])
    expect(trackedOverlaps([a, { ...hry, date: "d2" }], tracked)).toEqual([])
    // Overlaps between blocks the copy did not create are not reported; two tracked ones once.
    expect(trackedOverlaps([a, hry], new Set())).toEqual([])
    expect(trackedOverlaps([a, hry], new Set(["a", "b"]))).toHaveLength(1)
  })
})
