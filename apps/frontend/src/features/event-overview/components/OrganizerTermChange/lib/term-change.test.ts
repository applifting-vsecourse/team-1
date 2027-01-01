import { describe, expect, it } from "vitest"

import type { TermChangeOption } from "@/features/event-overview/api/termChange"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import {
  nextTermIds,
  termChangeAction,
  termChangeCandidates,
} from "@/features/event-overview/components/OrganizerTermChange/lib/term-change"

const option = (id: string, rest: Partial<TermChangeOption> = {}): TermChangeOption => ({
  id,
  name: null,
  startsOn: "2027-07-01",
  endsOn: "2027-07-07",
  selected: false,
  canAdd: true,
  ...rest,
})
const term = (termId: string, status: TermStatusDetail["status"]): TermStatusDetail => ({
  termId,
  roomName: null,
  name: null,
  startsOn: "2027-07-01",
  endsOn: "2027-07-07",
  status,
  priceCzk: 0,
  owedCzk: 0,
  debtCzk: 0,
  confirmationExceedsCapacity: false,
  confirmationNextOccupied: 1,
  capacity: 10,
  occupied: 0,
  confirmationCapacity: 10,
  confirmationOccupied: 0,
  confirmationDueCzk: 0,
  waitlistPosition: null,
  allowedStatuses: [],
  history: [],
  substituteRecords: [],
})
const options = [
  option("t1", { selected: true }),
  option("t2", { selected: true }),
  option("t3"),
  option("t4", { canAdd: false }),
  option("t5"),
]
const candidateIds = (current: TermStatusDetail | null, existing: string[] = []) =>
  termChangeCandidates(options, current, existing).map(({ id }) => id)

describe("term change", () => {
  it("swaps a current term, restores a cancelled one, else adds", () => {
    expect(termChangeAction(term("t1", "CONFIRMED"))).toBe("swap")
    expect(termChangeAction(term("t3", "CANCELLED"))).toBe("restore")
    expect(termChangeAction(null)).toBe("add")
  })

  it("offers only the terms the action can use", () => {
    expect(candidateIds(term("t1", "CONFIRMED"))).toEqual(["t3", "t4", "t5"])
    expect(candidateIds(term("t3", "CONFIRMED"))).toEqual([])
    expect(candidateIds(term("missing", "CONFIRMED"))).toEqual([])
    expect(candidateIds(term("t3", "CANCELLED"), ["t3"])).toEqual(["t3"])
    expect(candidateIds(null, ["t3"])).toEqual(["t5"])
  })

  it("keeps the other current terms in a swap and sends only the new one otherwise", () => {
    expect(nextTermIds(options, term("t1", "CONFIRMED"), "t3")).toEqual(["t2", "t3"])
    expect(nextTermIds(options, null, "t3")).toEqual(["t3"])
    expect(nextTermIds(options, null, undefined)).toEqual([])
  })
})
