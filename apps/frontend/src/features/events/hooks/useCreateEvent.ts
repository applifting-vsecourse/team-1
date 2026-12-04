import { useMutation, useQueryClient } from "@tanstack/react-query"

import { eventKeys } from "@/lib/queryKeys"

import { createEvent } from "@/features/events/api/events"

export function useCreateEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createEvent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
  })
}
