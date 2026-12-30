import { useEffect } from "react"
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { useRouterState } from "@tanstack/react-router"

import { eventKeys } from "@/lib/queryKeys"

import {
  eventQueryOptions,
  markEventSectionRead,
  type OrganizerEvent,
} from "@/features/events/api/events"
import { useCurrentEventSection } from "@/features/events/lib/event-sections"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

const pendingByClient = new WeakMap<QueryClient, Set<string>>()

export function useMarkEventSectionRead(eventId: string) {
  const queryClient = useQueryClient()
  const { data: event } = useQuery(eventQueryOptions(eventId))
  const { key } = useCurrentEventSection(eventId)
  const pathname = useRouterState({
    select: ({ location, resolvedLocation, matches }) =>
      resolvedLocation?.pathname === location.pathname &&
      matches.every(
        (match) =>
          match.status === "success" && !("globalNotFound" in match && match.globalNotFound),
      )
        ? location.pathname
        : null,
  })
  const unreadSection =
    event && !isEventSetupIncomplete(event)
      ? (event.unvisitedSections ?? event.newSections)?.find((section) => section === key)
      : undefined

  useEffect(() => {
    if (!pathname || !unreadSection) return

    const section = unreadSection
    const pending = pendingByClient.get(queryClient) ?? new Set<string>()
    pendingByClient.set(queryClient, pending)
    const requestKey = JSON.stringify([eventId, section])
    if (pending.has(requestKey)) return
    pending.add(requestKey)

    async function acknowledgeSection() {
      try {
        await markEventSectionRead(eventId, section)
        const queryKey = eventKeys.detail(eventId)
        const filters = { queryKey, exact: true }
        const isFetchingDetail = queryClient.isFetching(filters) > 0
        // A detail response started before the acknowledgement could restore the dot.
        if (isFetchingDetail) await queryClient.cancelQueries(filters)
        queryClient.setQueryData<OrganizerEvent>(queryKey, (current) =>
          current
            ? {
                ...current,
                newSections: current.newSections?.filter((key) => key !== section),
                unvisitedSections: current.unvisitedSections?.filter((key) => key !== section),
              }
            : current,
        )
        if (isFetchingDetail) void queryClient.invalidateQueries(filters)
      } catch {
        // Keep the marker and retry when the section is opened again.
      } finally {
        pending.delete(requestKey)
      }
    }

    void acknowledgeSection()
  }, [eventId, pathname, queryClient, unreadSection])
}
