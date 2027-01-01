import { useMutation, useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"

import { roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import { deleteRoom, type Room, type TermRooms } from "@/features/events/api/rooms"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"

/** Deletes a room and says what it would do: to the capacity, and whether someone sleeps there. */
export function useDeleteRoom({
  term,
  room,
  onSaved,
  onDeleted,
}: {
  term: TermRooms
  room: Room
  onSaved: () => Promise<void>
  onDeleted: () => void
}) {
  const { t } = useTranslation("events")
  const mutation = useMutation({
    mutationFn: (isLockConfirmed: boolean) =>
      isLockConfirmed
        ? deleteRoom(term.eventId, term.termId, room.id, true)
        : deleteRoom(term.eventId, term.termId, room.id),
    onSuccess: async () => {
      await onSaved()
      onDeleted()
    },
  })
  const { data: assignments } = useQuery(roomAssignmentsQueryOptions(term.eventId, term.termId))
  const assignment = assignments?.rooms.find((candidate) => candidate.id === room.id)
  const isOccupied =
    (assignment !== undefined && occupiedBeds(assignment) > 0) ||
    apiErrorCode(mutation.error) === "ROOM_HAS_ASSIGNMENTS"
  const confirmed =
    assignments &&
    [
      ...assignments.unassigned,
      ...assignments.rooms.flatMap((candidate) => candidate.participants),
    ].filter((person) => person.status === "CONFIRMED").length
  const before =
    term.roomMode === "GENDERED" && room.gender ? term.capacity[room.gender] : term.capacity.total
  const capacityImpact = t(
    term.roomMode === "SHARED"
      ? "rooms.deleteImpact"
      : room.gender === "FEMALE"
        ? "rooms.deleteFemaleImpact"
        : "rooms.deleteMaleImpact",
    { before, after: before - room.beds },
  )
  const errorCode = apiErrorCode(mutation.error)

  return { mutation, errorCode, isOccupied, confirmed, capacityImpact }
}
