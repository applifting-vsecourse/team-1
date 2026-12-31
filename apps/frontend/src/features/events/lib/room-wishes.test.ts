import { describe, expect, it } from "vitest"

import type { RoomAssignments } from "@/features/events/api/room-assignments"

import { countOpenWishes, wishRows } from "./room-wishes"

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

describe("wishRows", () => {
  it("lists all wishes with the room of their author, the impossible ones first", () => {
    const rows = wishRows(assignments)
    expect(rows.all.map((row) => [row.wish.status, row.roomName])).toEqual([
      ["impossible", "R"],
      ["unfulfilled", null],
      ["fulfilled", "R"],
    ])
    expect(rows.unfulfilled).toHaveLength(1)
  })

  it("is empty until the assignments are loaded", () => {
    expect(wishRows(undefined).all).toEqual([])
  })
})

describe("countOpenWishes", () => {
  it("counts the wishes that are not fulfilled, in the rooms and without a room", () => {
    expect(countOpenWishes(assignments)).toBe(2)
    expect(countOpenWishes(undefined)).toBe(0)
  })
})
