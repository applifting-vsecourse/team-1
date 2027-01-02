import { useMutation, useQueryClient } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"
import { eventKeys } from "@/lib/queryKeys"

import {
  createTeamMember,
  removeTeamMember,
  updateTeamMember,
  type TeamMemberInput,
  type TeamMemberUpdate,
} from "@/features/team/api/team"

/** The team takes beds, so every number of the event (capacity, rooms, overview) refetches. */
function useRefreshEvent(eventId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
}

export function useCreateTeamMember(eventId: string) {
  const refresh = useRefreshEvent(eventId)
  return useMutation({
    networkMode: "always",
    mutationFn: (input: TeamMemberInput) => createTeamMember(eventId, input),
    onSuccess: refresh,
  })
}

export function useUpdateTeamMember(eventId: string, memberId: string) {
  const refresh = useRefreshEvent(eventId)
  return useMutation({
    networkMode: "always",
    mutationFn: ({
      input,
      confirmedRoomIds,
    }: {
      input: TeamMemberUpdate
      confirmedRoomIds: string[]
    }) => updateTeamMember(eventId, memberId, input, confirmedRoomIds),
    onError: (error) => {
      if (["ROOM_LOCKED", "TEAM_MEMBER_CHANGED"].includes(apiErrorCode(error) ?? "")) void refresh()
    },
    onSuccess: refresh,
  })
}

export function useRemoveTeamMember(eventId: string, memberId: string) {
  const refresh = useRefreshEvent(eventId)
  return useMutation({
    networkMode: "always",
    mutationFn: (confirmedRoomIds: string[]) =>
      removeTeamMember(eventId, memberId, confirmedRoomIds),
    onError: (error) => {
      if (apiErrorCode(error) === "ROOM_LOCKED") void refresh()
    },
    onSuccess: refresh,
  })
}
