import { useQueryClient } from "@tanstack/react-query"

import { eventKeys, participantKeys } from "@/lib/queryKeys"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

/**
 * A kept amount moves the overpayment, the application history and the event's economics, so all
 * of them are refetched; the dialog stays pending until they are current.
 */
export function useRefreshAfterCancellationFee(eventId: string) {
  const client = useQueryClient()
  return () =>
    Promise.all([
      client.invalidateQueries({
        queryKey: overviewKeys.all(),
        predicate: (query) => query.queryKey[1] !== overviewKeys.refundPreviewSegment,
      }),
      client.invalidateQueries({ queryKey: participantKeys.applications() }),
      client.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
    ])
}
