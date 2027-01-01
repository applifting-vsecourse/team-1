import type {
  AssignmentParticipant,
  RoomAssignments,
  RoomWish,
} from "@/features/events/api/room-assignments"

export const WISH_FILTERS = ["all", "unfulfilled", "impossible", "fulfilled"] as const
export type WishFilter = (typeof WISH_FILTERS)[number]

export type WishRow = {
  participant: AssignmentParticipant
  /** Null while the participant has no bed. */
  roomName: string | null
  wish: RoomWish
}

/** Every wish for a roommate in the term by its status; `all` starts with those that need attention. */
export function wishRows(assignments: RoomAssignments | undefined): Record<WishFilter, WishRow[]> {
  const rows = [
    ...(assignments?.rooms ?? []).flatMap((room) =>
      room.participants.map((participant) => ({ participant, roomName: room.name })),
    ),
    ...(assignments?.unassigned ?? []).map((participant) => ({ participant, roomName: null })),
  ].flatMap((entry) => entry.participant.wishes.map((wish) => ({ ...entry, wish })))
  const withStatus = (status: RoomWish["status"]) =>
    rows.filter((row) => row.wish.status === status)
  const impossible = withStatus("impossible")
  const unfulfilled = withStatus("unfulfilled")
  const fulfilled = withStatus("fulfilled")
  return { all: [...impossible, ...unfulfilled, ...fulfilled], impossible, unfulfilled, fulfilled }
}

/** Wishes for a roommate that are not fulfilled, over everybody in the term. */
export function countOpenWishes(assignments: RoomAssignments | undefined): number {
  const { impossible, unfulfilled } = wishRows(assignments)
  return impossible.length + unfulfilled.length
}
