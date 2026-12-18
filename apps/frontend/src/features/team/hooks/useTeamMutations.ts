import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventKeys } from "@/lib/queryKeys"

import {
  createTeamMember,
  removeTeamMember,
  updateTeamMember,
  type TeamMemberInput,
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
    mutationFn: (input: TeamMemberInput) => updateTeamMember(eventId, memberId, input),
    onSuccess: refresh,
  })
}

export function useRemoveTeamMember(eventId: string, memberId: string) {
  const refresh = useRefreshEvent(eventId)
  return useMutation({
    networkMode: "always",
    mutationFn: () => removeTeamMember(eventId, memberId),
    onSuccess: refresh,
  })
}
