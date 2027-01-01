import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"

/** Rooms whose list of people or beds can be opened: in the assignment only the occupied ones. */
export function expandableRoomIds(
  view: "assignment" | "overview",
  rooms: TermRooms["rooms"],
  assignedRooms: AssignmentRoom[] | undefined,
): string[] {
  if (view === "overview") return rooms.map((room) => room.id)
  return (assignedRooms ?? []).filter((room) => occupiedBeds(room) > 0).map((room) => room.id)
}
