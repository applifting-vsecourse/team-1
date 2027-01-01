import { describe, expect, it } from "vitest"

import type { ProgramBlock, TermProgram } from "@/features/program/api/program"
import { withMovedBlock } from "@/features/program/lib/moved-block"

const block = (id: string, date = "2027-07-13") =>
  ({ id, date, startTime: "10:00", endTime: "11:00" }) as ProgramBlock
const term = { termId: "t1", blocks: [block("a"), block("b")] } as TermProgram

describe("withMovedBlock", () => {
  it("puts only the moved block in its new place", () => {
    const moved = block("b", "2027-07-14")
    expect(withMovedBlock(term, moved).blocks).toEqual([block("a"), moved])
    expect(term.blocks[1]).toEqual(block("b"))
  })

  it("keeps the term when nothing moves or the block is of another term", () => {
    expect(withMovedBlock(term, undefined)).toBe(term)
    expect(withMovedBlock(term, block("other"))).toBe(term)
  })
})
