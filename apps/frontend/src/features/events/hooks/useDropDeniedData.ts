import { useEffect } from "react"
import { useQueryClient, type QueryKey } from "@tanstack/react-query"

import { isForbidden } from "@/lib/api-client"

/**
 * A query keeps its last data through a failed reload, and a later outage replaces the 403. So
 * the data a refusal took away is dropped from the cache until it loads again.
 */
export function useDropDeniedData(queryKey: QueryKey, error: unknown) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!isForbidden(error)) return
    const query = queryClient.getQueryCache().find({ queryKey, exact: true })
    if (query?.state.data !== undefined) query?.setState({ data: undefined })
  })
}
