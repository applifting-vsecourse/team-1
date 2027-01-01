import { describe, expect, it } from "vitest"

import type { ProgramBlock, TermProgram } from "@/features/program/api/program"
import { calendarLanes } from "@/features/program/lib/calendar"
import { withMovedBlock } from "@/features/program/lib/moved-block"

const block = (id: string, date = "2027-07-13"): ProgramBlock => ({
  id,
  date,
  startTime: "10:00",
  endTime: "11:00",
  name: id,
  place: null,
  description: null,
})
const term: TermProgram = {
  termId: "t1",
  termName: null,
  startsOn: "2027-07-13",
  endsOn: "2027-07-14",
  blocks: [block("a"), block("b")],
}

describe("withMovedBlock", () => {
  it("moves only the times, preserving details refreshed during the save", () => {
    const current = { ...block("b"), name: "Workshop", place: "Hall", description: "Bring paper" }
    const original = { ...term, blocks: [block("a"), current] }
    const times = { date: "2027-07-14", startTime: "09:00", endTime: "10:00" }
    const result = withMovedBlock(original, { ...block("b"), ...times })
    expect(result.blocks).toEqual([block("a"), { ...current, ...times }])
    expect(result.blocks[0]).toBe(original.blocks[0])
    expect(original.blocks[1]).toMatchObject({
      date: "2027-07-13",
      startTime: "10:00",
      endTime: "11:00",
    })
  })

  it("orders the new time by start, then end, without reordering the original term", () => {
    const early = { ...block("c"), startTime: "09:00" }
    const late = { ...block("a"), endTime: "12:00" }
    const nextDay = block("b", "2027-07-14")
    const original = { ...term, blocks: [early, late, nextDay] }
    expect(withMovedBlock(original, block("b")).blocks).toEqual([early, block("b"), late])
    expect(original.blocks).toEqual([early, late, nextDay])
  })

  it("hides the same block behind +1 as the server when three times match", () => {
    const original = { ...term, blocks: [block("b"), block("c"), block("a", "2027-07-14")] }
    const result = withMovedBlock(original, block("a"))
    const lanes = calendarLanes(result.blocks)
    expect(lanes.visible.map(({ block }) => block.id)).toEqual(["a", "b"])
    expect(lanes.overflow[0]?.hidden).toEqual([block("c")])
  })

  it("keeps the term when nothing moves or the block is of another term", () => {
    expect(withMovedBlock(term, undefined)).toBe(term)
    expect(withMovedBlock(term, block("other"))).toBe(term)
  })
})
