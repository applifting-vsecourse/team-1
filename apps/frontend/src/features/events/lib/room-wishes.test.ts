import { describe, expect, it } from "vitest"

import type { RoomAssignments } from "@/features/events/api/room-assignments"

import { countOpenWishes } from "./room-wishes"

type Participant = RoomAssignments["rooms"][number]["participants"][number]
type Status = Participant["wishes"][number]["status"]

const participant = (...statuses: Status[]): Participant => ({
  applicationId: "a",
  applicationTermId: "at",
  firstName: "Jana",
  lastName: "Nováková",
  gender: "FEMALE",
  birthYear: 2010,
  status: "CONFIRMED",
  individualAccommodation: false,
  accommodationRequest: null,
  wishes: statuses.map((status, index) => ({ name: `W${index}`, status, roomName: null })),
})

describe("countOpenWishes", () => {
  it("counts the wishes that are not fulfilled, in the rooms and without a room", () => {
    const assignments: RoomAssignments = {
      eventId: "e",
      termId: "t",
      rooms: [
        {
          id: "r",
          name: "R",
          gender: null,
          capacity: 1,
          extraBeds: 0,
          beds: 1,
          participants: [participant("fulfilled", "impossible")],
        },
      ],
      unassigned: [{ ...participant("unfulfilled"), alsoInTerms: [] }],
      warnings: [],
      summary: { violations: 0, acknowledged: 0, confirmedWithoutBed: 0 },
    }
    expect(countOpenWishes(assignments)).toBe(2)
    expect(countOpenWishes(undefined)).toBe(0)
  })
})
