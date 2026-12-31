import type { RoomAssignments } from "@/features/events/api/room-assignments"

/** Wishes for a roommate that are not fulfilled, over everybody in the term. */
export function countOpenWishes(assignments: RoomAssignments | undefined): number {
  return [
    ...(assignments?.rooms.flatMap((room) => room.participants) ?? []),
    ...(assignments?.unassigned ?? []),
  ]
    .flatMap((participant) => participant.wishes)
    .filter((wish) => wish.status !== "fulfilled").length
}
