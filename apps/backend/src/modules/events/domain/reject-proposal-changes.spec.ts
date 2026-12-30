import { ProposalSaveState, rejectProposalChanges } from "@/modules/events/domain/room-proposal"

const termId = "summer"
const move = { applicationTermId: "eva", previousRoomId: "a", roomId: "b" }
const swap = { applicationTermId: "jana", previousRoomId: "b", roomId: "a" }

function state(): ProposalSaveState {
  return {
    applications: [
      {
        id: "eva",
        status: "CONFIRMED",
        roomAssignment: { roomId: "a", isLocked: false },
        application: { gender: "FEMALE", individualAccommodation: false },
      },
      {
        id: "jana",
        status: "CONFIRMED",
        roomAssignment: { roomId: "b", isLocked: false },
        application: { gender: "FEMALE", individualAccommodation: false },
      },
    ],
    rooms: ["a", "b"].map((id) => ({
      id,
      termId,
      gender: null,
      individual: false,
      isLocked: false,
      hasIndividualOccupant: false,
      capacity: 1,
      extraBeds: 0,
      assignedCount: 1,
    })),
  }
}

describe("rejectProposalChanges", () => {
  it("only requires publication confirmation for a valid save of a published proposal", () => {
    const current = state()
    const published = { published: true, confirmed: false }
    expect(rejectProposalChanges(termId, [move], current, published)).toBe("ROOM_FULL")
    expect(rejectProposalChanges(termId, [move, swap], current, published)).toBe(
      "ROOM_PROPOSAL_PUBLISHED_CONFIRMATION_REQUIRED",
    )
    expect(
      rejectProposalChanges(termId, [move, swap], current, { ...published, confirmed: true }),
    ).toBeNull()
  })

  it("allows a swap between full rooms but rejects one move without a bed at its destination", () => {
    const current = state()
    expect(rejectProposalChanges(termId, [move], current)).toBe("ROOM_FULL")
    expect(rejectProposalChanges(termId, [move, swap], current)).toBeNull()
    expect(rejectProposalChanges(termId, [swap, move], current)).toBeNull()
  })

  it("accepts a new assignment only when the participant is still unassigned", () => {
    const current = state()
    const placement = { applicationTermId: "eva", roomId: "b" }
    current.rooms[1]!.capacity = 2
    expect(rejectProposalChanges(termId, [placement], current)).toBe("ROOM_PROPOSAL_OUTDATED")
    current.applications[0]!.roomAssignment = null
    expect(rejectProposalChanges(termId, [placement], current)).toBeNull()
    expect(rejectProposalChanges(termId, [move], current)).toBe("ROOM_PROPOSAL_OUTDATED")
  })

  it("rejects moving a participant who was locked after the preview", () => {
    const current = state()
    current.rooms[1]!.capacity = 2
    current.applications[0]!.roomAssignment = { roomId: "a", isLocked: true }
    expect(rejectProposalChanges(termId, [move], current)).toBe("ROOM_PROPOSAL_OUTDATED")
  })

  it.each(["a", "b"])("rejects a move when room %s was locked after the preview", (id) => {
    const current = state()
    current.rooms[1]!.capacity = 2
    current.rooms.find((room) => room.id === id)!.isLocked = true
    expect(rejectProposalChanges(termId, [move], current)).toBe("ROOM_PROPOSAL_OUTDATED")
  })

  it("rejects a move when the participant is no longer confirmed", () => {
    const current = state()
    current.applications[0]!.status = "TO_EVALUATE"
    expect(rejectProposalChanges(termId, [move], current)).toBe("ROOM_ASSIGNMENT_STATUS_INVALID")
  })

  it("rejects a participant listed twice even when the room has enough beds", () => {
    const current = state()
    current.rooms[1]!.capacity = 5
    expect(rejectProposalChanges(termId, [move, move], current)).toBe("ROOM_PROPOSAL_OUTDATED")
  })

  it("checks both source and destination against the requested term", () => {
    for (const room of ["a", "b"]) {
      const current = state()
      current.rooms.find(({ id }) => id === room)!.termId = "other"
      expect(rejectProposalChanges(termId, [move], current)).toBe("ROOM_NOT_IN_TERM")
    }
  })
})
