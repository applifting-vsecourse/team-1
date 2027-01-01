import { useQueryClient } from "@tanstack/react-query"

import { useOnPragueDayChange } from "@/hooks/useOnPragueDayChange"
import { todayIsoInAppZone } from "@/lib/date-input"

import {
  eventTransportQueryOptions,
  termTransportParticipantsQueryOptions,
  transportKeys,
} from "@/features/transport/api/transport"
import { withoutEndedExcess } from "@/features/transport/components/TransportList/lib/withoutEndedExcess"

/** Drops the capacity warnings of a term the moment its last day is over. */
export function useForgetEndedExcess(eventId: string) {
  const client = useQueryClient()
  // `exceededBy` stops counting after the last day of the term, the server decides by the day.
  useOnPragueDayChange(async () => {
    const filters = { queryKey: transportKeys.event(eventId) }
    // Invalidating joins a first load already on its way, which may carry yesterday's answer.
    await client.cancelQueries(filters)
    // Yesterday's warnings and editors go at once: they would stay for good if the refresh failed.
    const today = todayIsoInAppZone()
    const data = client.setQueryData(
      eventTransportQueryOptions(eventId).queryKey,
      (data) => data && withoutEndedExcess(data, today),
    )
    // Closes an open bulk assignment too, its preview may still warn about the ended term.
    for (const { termId } of data?.terms.filter(({ endsOn }) => endsOn < today) ?? []) {
      client.setQueryData(
        termTransportParticipantsQueryOptions(eventId, termId).queryKey,
        (roster) => roster && { ...roster, isEditable: false },
      )
    }
    await client.invalidateQueries(filters)
  })
}
