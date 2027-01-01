import { useMutation, useQueryClient } from "@tanstack/react-query"

import { mealKeys, mealScheduleQueryOptions } from "@/features/meals/api/meals"

/** Saves a change of the schedule and reloads what is computed from it. */
export function useScheduleMutation(eventId: string, onSuccess?: () => void) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (save: () => Promise<void>) => save(),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries(mealScheduleQueryOptions(eventId)),
        client.invalidateQueries({ queryKey: mealKeys.summary(eventId) }),
      ])
      onSuccess?.()
    },
  })
}
