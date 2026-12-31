import type {
  AssignmentParticipant,
  AssignmentRoom,
  RoomAssignments,
  RoomProposal,
  RoomProposalWish,
} from "@/features/events/api/room-assignments"

/** An unsaved proposal kept in the browser until the organizer confirms it. */
export type RoomDraft = {
  /** Proposed room of an application in the term, by `applicationTermId`; edits change it. */
  placements: Record<string, string>
  previousRooms?: Record<string, string>
  wishes: RoomProposalWish[]
  unplaced: RoomProposal["unplaced"]
}

export const toDraft = (proposal: RoomProposal): RoomDraft => ({
  placements: Object.fromEntries(
    proposal.placements.map((item) => [item.applicationTermId, item.roomId]),
  ),
  previousRooms: Object.fromEntries(
    proposal.placements.flatMap(({ applicationTermId, previousRoomId }) =>
      previousRoomId ? [[applicationTermId, previousRoomId]] : [],
    ),
  ),
  wishes: proposal.wishes,
  unplaced: proposal.unplaced,
})

/** Who is proposed into a room. */
export const proposedIn = (draft: RoomDraft, roomId: string): string[] =>
  Object.entries(draft.placements)
    .filter(([, room]) => room === roomId)
    .map(([id]) => id)

export function changedPlacements(draft: RoomDraft): RoomProposal["placements"] {
  return Object.entries(draft.placements).flatMap(([applicationTermId, roomId]) => {
    const previousRoomId = draft.previousRooms?.[applicationTermId]
    if (previousRoomId === roomId) return []
    return [{ applicationTermId, roomId, ...(previousRoomId ? { previousRoomId } : {}) }]
  })
}

export const stayingIn = (room: AssignmentRoom, draft: RoomDraft) =>
  room.participants.filter((person) => draft.placements[person.applicationTermId] === undefined)

const draftOccupiedBeds = (room: AssignmentRoom, draft: RoomDraft): number =>
  (room.team?.length ?? 0) + stayingIn(room, draft).length + proposedIn(draft, room.id).length

/** Beds left in a room once the draft is applied. */
export const draftFreeBeds = (room: AssignmentRoom, draft: RoomDraft): number =>
  Math.max(0, room.beds - draftOccupiedBeds(room, draft))

/** Wishes that stay unfulfilled: nobody the name stands for sleeps in the wisher's room. */
export function unfulfilledWishes(
  rooms: readonly AssignmentRoom[],
  draft: RoomDraft,
): RoomProposalWish[] {
  const roomOf = (id: string): string | undefined =>
    draft.placements[id] ??
    rooms.find((room) => room.participants.some((p) => p.applicationTermId === id))?.id
  return draft.wishes.filter((wish) => {
    const own = roomOf(wish.applicationTermId)
    return own === undefined || !wish.matches.some((match) => roomOf(match) === own)
  })
}

/** Free beds of the draft a participant of that gender can be moved to, other than their own room. */
export function movableBeds(
  rooms: readonly AssignmentRoom[],
  draft: RoomDraft,
  person: { applicationTermId: string; gender: "FEMALE" | "MALE" },
): { room: AssignmentRoom; number: number }[] {
  const own = draft.placements[person.applicationTermId]
  return (
    rooms
      // Individual rooms and rooms used for an individual accommodation request stay manual.
      .filter(
        (room) =>
          room.id !== own &&
          !room.isLocked &&
          !room.individual &&
          !room.participants.some((participant) => participant.individualAccommodation) &&
          (room.gender === null || room.gender === person.gender),
      )
      .flatMap((room) => {
        const taken = draftOccupiedBeds(room, draft)
        return Array.from({ length: draftFreeBeds(room, draft) }, (_, index) => ({
          room,
          number: taken + index + 1,
        }))
      })
  )
}

/** Everybody in the term, in a room or without one, by `applicationTermId`. */
export const peopleById = ({
  unassigned,
  rooms,
}: Pick<RoomAssignments, "unassigned" | "rooms">): Map<string, AssignmentParticipant> =>
  new Map(
    [...unassigned, ...rooms.flatMap((room) => room.participants)].map((person) => [
      person.applicationTermId,
      person,
    ]),
  )
