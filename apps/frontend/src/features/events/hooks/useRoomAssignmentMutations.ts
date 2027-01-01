import { useMutation } from "@tanstack/react-query"

import { assignRoom, unassignRoom } from "@/features/events/api/room-assignments"

/** The two requests that put a participant into a room of the term and take them out of it. */
export function useRoomAssignmentMutations(term: { eventId: string; termId: string }) {
  const assign = useMutation({
    mutationFn: (input: {
      applicationTermId: string
      roomId: string
      isLockConfirmed?: boolean
      confirmedRoomIds: string[]
    }) => {
      const args = [term.eventId, term.termId, input.applicationTermId, input.roomId] as const
      if (input.confirmedRoomIds.length) {
        return assignRoom(...args, [], false, input.isLockConfirmed, input.confirmedRoomIds)
      }
      return input.isLockConfirmed ? assignRoom(...args, [], false, true) : assignRoom(...args)
    },
  })
  const unassign = useMutation({
    mutationFn: ({
      id,
      isLockConfirmed,
      confirmedRoomIds,
    }: {
      id: string
      isLockConfirmed: boolean
      confirmedRoomIds: string[]
    }) => {
      const args = [term.eventId, term.termId, id] as const
      if (confirmedRoomIds.length) return unassignRoom(...args, isLockConfirmed, confirmedRoomIds)
      return isLockConfirmed ? unassignRoom(...args, true) : unassignRoom(...args)
    },
  })
  return { assign, unassign }
}
