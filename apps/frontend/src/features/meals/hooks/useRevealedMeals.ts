import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { eventOverviewKeys } from "@/lib/queryKeys"

import { organizerMealsQueryOptions } from "@/features/meals/api/meals"

/**
 * Loads an application's meal restrictions, which the server logs as viewed. Load them only when they are about to be
 * shown, and let the access log refetch once they arrive so the entry is already there.
 * `shouldReuse`: take what is already loaded instead of reading (and logging) again.
 */
export function useRevealedMeals(
  eventId: string,
  applicationId: string,
  { isEnabled, shouldReuse = false }: { isEnabled: boolean; shouldReuse?: boolean },
) {
  const client = useQueryClient()
  const query = useQuery({
    ...organizerMealsQueryOptions(eventId, applicationId),
    enabled: isEnabled,
    refetchOnMount: !shouldReuse,
    // The editor alone keeps nothing once closed: opening it again reads, and so logs, again.
    gcTime: shouldReuse ? 0 : undefined,
  })
  const { dataUpdatedAt } = query
  useEffect(() => {
    if (dataUpdatedAt) {
      void client.invalidateQueries({ queryKey: eventOverviewKeys.healthAccessLog(applicationId) })
    }
  }, [client, applicationId, dataUpdatedAt])
  return query
}
