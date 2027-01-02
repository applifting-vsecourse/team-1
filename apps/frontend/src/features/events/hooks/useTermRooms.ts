import { useQuery, useQueryClient } from "@tanstack/react-query"

import { eventKeys } from "@/lib/queryKeys"
import { roomCapacityIncreaseKey } from "@/lib/room-capacity-increase"

import { roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import { roomsQueryOptions } from "@/features/events/api/rooms"

/** The rooms of one term, who sleeps in them, and the refresh of everything a change of them touches. */
export function useTermRooms({
  eventId,
  termId,
  isRoomListShown,
}: {
  eventId: string
  termId: string | undefined
  /** The views without a list of rooms need only the people. */
  isRoomListShown: boolean
}) {
  const client = useQueryClient()
  const rooms = useQuery({
    ...roomsQueryOptions(eventId, termId ?? ""),
    enabled: termId !== undefined && isRoomListShown,
  })
  const assignments = useQuery({
    ...roomAssignmentsQueryOptions(eventId, termId ?? ""),
    enabled: termId !== undefined,
  })
  const refresh = async () => {
    if (termId) client.removeQueries({ queryKey: roomCapacityIncreaseKey(eventId, termId) })
    // The list, the event and everything loaded for it (rooms, capacity, occupancy).
    await client.invalidateQueries({ queryKey: eventKeys.all() })
  }
  return { rooms, assignments, refresh }
}
