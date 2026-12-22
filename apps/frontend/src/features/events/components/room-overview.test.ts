import { describe, expect, it } from "vitest"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { overviewBeds, overviewTotals } from "@/features/events/components/room-overview"

const room = (overrides: Partial<AssignmentRoom>): AssignmentRoom =>
  ({
    id: "r1",
    name: "101",
    capacity: 3,
    extraBeds: 0,
    beds: 3,
    gender: "FEMALE",
    individual: false,
    isLocked: false,
    participants: [],
    team: [],
    ...overrides,
  })

const member = {
  teamMemberTermId: "tmt1",
  teamMemberId: "tm1",
  name: "Jana Nováková",
  function: "Zdravotnice",
  gender: "FEMALE" as const,
}

describe("overviewBeds", () => {
  it("lists the team after the participants and keeps the rest as free beds", () => {
    const beds = overviewBeds(room({ team: [member] }))
    expect(beds.map((bed) => bed.kind)).toEqual(["team", "free", "free"])
  })

  it("counts the team as occupied in the totals", () => {
    expect(overviewTotals([room({ team: [member] })])).toMatchObject({ occupied: 1, free: 2 })
  })
})
