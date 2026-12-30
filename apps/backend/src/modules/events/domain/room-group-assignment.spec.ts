import {
  groupAssignmentOptions,
  planGroupDestination,
  type RoomGroupState,
} from "@/modules/events/domain/room-group-assignment"

const room = {
  id: "target",
  name: "room a",
  isLocked: false,
  gender: null,
  individual: false,
  freeBeds: 1,
  beds: 3,
}
const applications = [
  { id: "a1", applicationId: "a", roomAssignment: null },
  {
    id: "b1",
    applicationId: "b",
    roomAssignment: { isLocked: true, room: { id: "source", name: "Room B", isLocked: true } },
  },
  { id: "c1", applicationId: "c", roomAssignment: { isLocked: false, room } },
]
const term = {
  termId: "t2",
  name: null,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  applications,
  rooms: [room],
}
const state: RoomGroupState = { roomName: "Room A", participants: [], terms: [term] }
const selection = {
  termId: term.termId,
  roomId: room.id,
  extraBeds: 1,
  placements: [
    { applicationTermId: "a1", sourceRoomId: null, confirmLocked: false },
    { applicationTermId: "b1", sourceRoomId: "source", confirmLocked: true },
    { applicationTermId: "c1", sourceRoomId: null, confirmLocked: false },
  ],
}

describe("group assignment across terms", () => {
  it("omits already assigned participants but shows eligible terms even when they have no match", () => {
    const options = groupAssignmentOptions({
      ...state,
      terms: [term, { ...term, termId: "t3", rooms: [] }],
    })
    expect(options.terms).toMatchObject([
      { room: { id: room.id }, applications: [applications[0], applications[1]] },
      { room: null, applications },
    ])
  })

  it("allocates a free bed before adding an extra one and leaves existing matches alone", () => {
    expect(planGroupDestination(state, selection, ["source"])).toEqual({
      changes: [
        { application: applications[0], addExtraBed: false },
        { application: applications[1], addExtraBed: true },
      ],
    })
  })

  it("rejects stale changes and enforces the maximum confirmed beds and each lock", () => {
    expect(planGroupDestination(state, selection, [])).toEqual({ error: "ROOM_LOCKED" })
    expect(planGroupDestination(state, { ...selection, extraBeds: 0 }, ["source"])).toEqual({
      error: "ROOM_FULL",
    })
    const placement = selection.placements[1]
    expect(
      planGroupDestination(
        state,
        { ...selection, placements: [{ ...placement, confirmLocked: false }] },
        ["source"],
      ),
    ).toEqual({ error: "ROOM_ASSIGNMENT_LOCKED" })
    expect(
      planGroupDestination(
        state,
        { ...selection, placements: [{ ...placement, sourceRoomId: null }] },
        ["source"],
      ),
    ).toEqual({ error: "ROOM_MOVE_OUTDATED" })
    expect(planGroupDestination(state, { ...selection, roomId: "foreign" }, [])).toEqual({
      error: "FORBIDDEN",
    })
  })
})
