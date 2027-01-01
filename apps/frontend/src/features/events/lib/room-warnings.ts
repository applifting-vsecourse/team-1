import type { AssignmentRoom, RoomWarning } from "@/features/events/api/room-assignments"

/** Warnings about one room, in the order the rules list them. */
export const warningsOfRoom = (warnings: RoomWarning[], roomId: string): RoomWarning[] =>
  warnings.filter((warning) => warning.roomId === roomId)

/** The kinds of the warnings nobody has confirmed yet, which the room is marked with. */
export const openWarningKinds = (warnings: RoomWarning[]): RoomWarning["kind"][] =>
  warnings.filter((warning) => !warning.acknowledged).map((warning) => warning.kind)

/** A locked participant whose requirements changed after the lock. */
export function hasRoomRequirementsWarning(room: AssignmentRoom): boolean {
  return room.participants.some(
    (participant) => participant.isLocked && participant.requirementsWarning,
  )
}

/** Individual rooms have no gender in either mode; with only those the mode is not shared. */
export function hasOnlySharedRooms(rooms: AssignmentRoom[]): boolean {
  const regularRooms = rooms.filter((room) => !room.individual)
  return regularRooms.length > 0 && regularRooms.every((room) => room.gender === null)
}
