import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { eventOverviewKeys } from "@/lib/queryKeys"

import { organizerMealsQueryOptions } from "@/features/meals/api/meals"

/**
 * Loads an application's meal restrictions, which the server logs as viewed. Load them only when they are about to be
 * shown, and let the access log refetch once they arrive so the entry is already there.
 * An editor has its own read so a displayed row cannot supply the editor with unaudited cached values.
 */
export function useRevealedMeals(
  eventId: string,
  applicationId: string,
  { isEnabled, editorId }: { isEnabled: boolean; editorId?: string },
) {
  const client = useQueryClient()
  const query = useQuery({
    ...organizerMealsQueryOptions(eventId, applicationId, editorId),
    enabled: isEnabled,
    ...(editorId && { gcTime: 0, staleTime: "static" }),
  })
  const { dataUpdatedAt } = query
  useEffect(() => {
    if (dataUpdatedAt) {
      void client.invalidateQueries({ queryKey: eventOverviewKeys.healthAccessLog(applicationId) })
    }
  }, [client, applicationId, dataUpdatedAt])
  return query
}
