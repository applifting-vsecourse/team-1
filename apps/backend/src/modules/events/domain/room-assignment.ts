import { computeFreeRoomBeds } from "@/modules/applications/domain/capacity"
import { ApplicationTermStatus, isAssignable } from "@/modules/applications/domain/evaluation"
import { RoomWarning, RoomWarningsSummary } from "@/modules/events/domain/room-warnings"
import { RoomWishStatus } from "@/modules/events/domain/room-wish-status"
import { LockedRequirementsWarning } from "@/modules/notifications/domain/locked-requirements-warning"
import { Gender } from "@/shared/domain/gender"

export type AssignmentRejection = "ROOM_ASSIGNMENT_STATUS_INVALID" | "ROOM_FULL"

/**
 * Why an application in a term cannot be put into a room, or null. Gender is not checked (a mixed
 * room is a warning of US-37) and a full room is never overfilled here. Putting
 * someone into the room they are in already is a no-op, so it is never rejected as full.
 */
export function rejectAssignment(input: {
  status: ApplicationTermStatus
  room: { capacity: number; extraBeds: number }
  assignedCount: number
  alreadyInRoom: boolean
}): AssignmentRejection | null {
  if (!isAssignable(input.status)) return "ROOM_ASSIGNMENT_STATUS_INVALID"
  if (input.alreadyInRoom) return null
  return computeFreeRoomBeds(input.room, input.assignedCount) <= 0 ? "ROOM_FULL" : null
}

const normalize = (name: string): string => name.trim().toLocaleLowerCase("cs")

/**
 * The room of another term that stands for the same room (AC3): the one with the same name. Names
 * are unique per term regardless of case, and copying rooms between terms (US-100) keeps them.
 */
export function findSameNamedRoom<T extends { name: string }>(
  rooms: readonly T[],
  name: string,
): T | undefined {
  return rooms.find((room) => normalize(room.name) === normalize(name))
}

export function isAssignmentChangeBlocked(
  assignment: { isLocked: boolean; roomId: string } | null,
  nextRoomId: string | null,
  isConfirmed: boolean,
): boolean {
  return !!assignment?.isLocked && assignment.roomId !== nextRoomId && !isConfirmed
}

/** Room locks and assignment locks are independent. Same-room writes leave both untouched. */
export function hasUnconfirmedRoomLock(
  source: { id: string; isLocked: boolean } | null,
  destination: { id: string; isLocked: boolean } | null,
  confirmedRoomIds: readonly string[],
): boolean {
  if (source?.id === destination?.id) return false
  return [source, destination].some((room) => room?.isLocked && !confirmedRoomIds.includes(room.id))
}

export type AssignmentParticipant = {
  isLocked: boolean
  requirementsWarning: LockedRequirementsWarning | null
  applicationTermId: string
  applicationId: string
  firstName: string
  lastName: string
  /** Year only, enough to tell namesakes apart in the overview (US-36); never the full date. */
  birthYear: number
  gender: Gender
  /** The applicant asked to settle the accommodation individually (US-38). */
  individualAccommodation: boolean
  /** The applicant's note to the request for individual accommodation; shown to organizers only. */
  accommodationRequest: string | null
  status: ApplicationTermStatus
  /** Who they wish to room with and whether that person is in their room (US-146); free text. */
  wishes: RoomWishStatus[]
}

/** Another assignable term of the same application and the rooms of that term. */
export type AssignmentOtherTerm = {
  termId: string
  name: string | null
  /** ISO dates, `2027-07-04`. */
  startsOn: string
  endsOn: string
  rooms: {
    id: string
    name: string
    gender: Gender | null
    individual: boolean
    isLocked: boolean
    beds: number
    freeBeds: number
  }[]
}

export type RoomMoveOption = AssignmentOtherTerm & {
  currentAssignment: {
    isLocked: boolean
    room: { id: string; name: string; isLocked: boolean }
  } | null
}

type OtherTermMove = {
  termId: string
  sourceRoomId: string | null
  destinationRoomId: string
  confirmExtraBed?: boolean
  confirmLocked?: boolean
}

export type RoomAssignmentCommand = {
  roomId: string
  alsoTermIds?: string[]
  confirmExtraBed?: boolean
  confirmLocked?: boolean
  confirmedRoomIds?: string[]
  move?: { sourceRoomId: string; otherTerms: OtherTermMove[] }
}

/** A retry after the move already succeeded may leave the participant where they are. */
export function isRoomMoveOutdated(
  actualRoomId: string | null,
  expectedRoomId: string | null,
  destinationRoomId: string,
): boolean {
  return actualRoomId !== expectedRoomId && actualRoomId !== destinationRoomId
}

export type UnassignedParticipant = AssignmentParticipant & { alsoInTerms: AssignmentOtherTerm[] }

/** A member of the organizing team in a term: shown beside the participants, assigned the same way. */
export type AssignmentTeamMember = {
  teamMemberTermId: string
  teamMemberId: string
  name: string
  function: string
  gender: Gender
}

export type AssignmentRoom = {
  id: string
  name: string
  capacity: number
  extraBeds: number
  beds: number
  gender: Gender | null
  /** Individual (mixed, family) room (US-145). */
  individual: boolean
  isLocked: boolean
  participants: AssignmentParticipant[]
  team: AssignmentTeamMember[]
}

export type TermAssignments = {
  roomsPublished: boolean
  eventId: string
  termId: string
  rooms: AssignmentRoom[]
  unassigned: UnassignedParticipant[]
  /** Members of the organizing team in this term who have no bed yet (D-372). */
  unassignedTeam: AssignmentTeamMember[]
  /** Rule warnings of the rooms (US-37); only organizers get them. */
  warnings: RoomWarning[]
  summary: RoomWarningsSummary
}
