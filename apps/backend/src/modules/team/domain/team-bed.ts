import type { Gender, GenderCounts } from "@/shared/domain/gender"
import type { ErrorCode } from "@/shared/errors/error-code"

export type TeamBedRoom = {
  gender: Gender | null
  individual: boolean
  isLocked: boolean
  /** Beds of the room nobody sleeps in; not above zero means the bed is an extra one. */
  freeBeds: number
}

export type TeamBedDecision = { ok: true } | { error: ErrorCode }

/**
 * Whether a member of the team may take a bed in `room` (D-372). It over-fills nothing silently:
 * when the bed would take the last free one of the room's pool below zero, the organizer has to
 * confirm the warning, and nobody is moved either way. A locked room is not changed by the team
 * either (D-363).
 *
 * `freeWithoutMember` are the free beds of the term with this member's own current bed given back,
 * so moving within a pool never counts as a new bed.
 */
export function decideTeamBed(input: {
  room: TeamBedRoom
  freeWithoutMember: GenderCounts
  isOverCapacityConfirmed: boolean
}): TeamBedDecision {
  const { room, freeWithoutMember, isOverCapacityConfirmed } = input
  if (room.isLocked) return { error: "ROOM_LOCKED" }
  // A full room is overfilled only knowingly, like for a participant, whatever the pool says.
  if (room.freeBeds <= 0 && !isOverCapacityConfirmed) return { error: "TEAM_BED_OVER_CAPACITY" }
  // An individual room's beds are outside the capacity until someone sleeps there.
  if (room.individual) return { ok: true }
  const pool = room.gender === null ? freeWithoutMember.FEMALE : freeWithoutMember[room.gender]
  if (pool - 1 < 0 && !isOverCapacityConfirmed) return { error: "TEAM_BED_OVER_CAPACITY" }
  return { ok: true }
}
