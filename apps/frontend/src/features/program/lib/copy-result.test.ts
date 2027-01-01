import { describe, expect, it } from "vitest"

import { copiedOverlaps, createdBlockIds } from "@/features/program/lib/copy-result"

const block = (id: string, startTime: string, endTime: string) => ({
  id,
  date: "2027-07-01",
  startTime,
  endTime,
  name: id,
  place: null,
  description: null,
})

const blocks = [block("old", "09:00", "10:00"), block("new", "09:30", "11:00")]

describe("copy result", () => {
  it("counts only the blocks an add created, and all after a replace", () => {
    expect([...createdBlockIds([blocks[0]!], blocks, "ADD")]).toEqual(["new"])
    expect([...createdBlockIds([blocks[0]!], blocks, "REPLACE")]).toEqual(["old", "new"])
  })

  it("reports overlaps only for the term copied into", () => {
    const copied = {
      termId: "a",
      result: { copied: 1, skipped: 0, overlaps: [] },
      blockIds: new Set(["new"]),
    }
    expect(copiedOverlaps(copied, { termId: "b", blocks })).toEqual([])
    expect(copiedOverlaps(copied, { termId: "a", blocks })).toHaveLength(1)
    expect(copiedOverlaps(null, { termId: "a", blocks })).toEqual([])
  })
})
