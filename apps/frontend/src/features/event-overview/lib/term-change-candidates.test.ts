import { describe, expect, it } from "vitest"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

import { termChangeCandidates } from "./term-change-candidates"

const option = (id: string, isSelected: boolean, canAdd = !isSelected) => ({
  id,
  selected: isSelected,
  canAdd,
})
const term = (termId: string, status: string) => ({ termId, status }) as TermStatusDetail

describe("termChangeCandidates", () => {
  it("offers a swap only from a term the options have as selected", () => {
    const confirmed = term("t1", "CONFIRMED")
    expect(
      termChangeCandidates([option("t1", true), option("t2", false, false)], confirmed),
    ).toEqual([option("t2", false, false)])
    // Restored a moment ago: the options still have it as cancelled.
    expect(termChangeCandidates([option("t1", false), option("t2", true)], confirmed)).toEqual([])
    expect(termChangeCandidates(undefined, confirmed)).toEqual([])
  })

  it("restores only the cancelled term itself and adds only a new one", () => {
    const options = [option("t1", false), option("t2", false), option("t3", false, false)]
    expect(termChangeCandidates(options, term("t1", "CANCELLED"))).toEqual([option("t1", false)])
    expect(termChangeCandidates(options, null, ["t1"])).toEqual([option("t2", false)])
  })
})
