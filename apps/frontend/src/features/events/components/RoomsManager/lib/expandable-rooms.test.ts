import { describe, expect, it } from "vitest"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { Room } from "@/features/events/api/rooms"

import { expandableRoomIds } from "./expandable-rooms"

const room = (id: string): Room => ({
  id,
  name: id,
  gender: null,
  capacity: 1,
  extraBeds: 0,
  beds: 1,
})
const assigned = (id: string, hasPerson: boolean): AssignmentRoom => ({
  ...room(id),
  participants: [],
  team: hasPerson
    ? [
        {
          teamMemberTermId: "m1",
          teamMemberId: "m",
          name: "Eva",
          function: "Cook",
          gender: "FEMALE",
        },
      ]
    : [],
})

describe("expandableRoomIds", () => {
  const rooms = [room("a"), room("b")]
  const assignedRooms = [assigned("a", true), assigned("b", false)]

  it("offers only occupied rooms in the assignment", () => {
    expect(expandableRoomIds("assignment", rooms, assignedRooms)).toEqual(["a"])
    expect(expandableRoomIds("assignment", rooms, undefined)).toEqual([])
  })

  it("offers every room in the overview, where free beds are listed too", () => {
    expect(expandableRoomIds("overview", rooms, assignedRooms)).toEqual(["a", "b"])
  })
})
