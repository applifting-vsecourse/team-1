import { eventKeys } from "@/lib/queryKeys"

/** Keys of the team feature; the team sits under the event, so one event invalidation refreshes it. */
export const teamKeys = {
  list: (eventId: string) => [...eventKeys.detail(eventId), "team"] as const,
  meals: (eventId: string, memberId: string, openingId: string) =>
    [...teamKeys.list(eventId), memberId, "meals", openingId] as const,
}
