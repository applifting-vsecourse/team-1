import { useState } from "react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Pagination } from "@/components/molecules/Pagination"
import { usePagination } from "@/hooks/usePagination"
import { cn } from "@/lib/utils"

import type { OrganizerEvent } from "@/features/events/api/events"
import {
  filterEvents,
  filtersKey,
  type EventFilters,
} from "@/features/events/components/EventList/lib/filter-events"

import { EventRow } from "./EventRow"
import { EventToolbar } from "./EventToolbar"

/** The toolbar (name, organization, status) and the events that match it, one row each. */
export function FilteredEvents({
  events,
  createdEventId,
}: {
  events: OrganizerEvent[]
  createdEventId?: string
}) {
  const { t } = useTranslation("events")
  const [filters, setFilters] = useState<EventFilters>({
    query: "",
    status: "all",
    organizationId: "all",
  })
  const organizations = new Map(
    events.map((event) => [event.organizationId, event.organizationName]),
  )
  const shown = filterEvents(events, filters)
  const { pageItems, ...pagination } = usePagination(shown, filtersKey(filters))

  return (
    <section className="flex flex-col gap-4 md:gap-6">
      <EventToolbar
        organizations={organizations}
        filters={filters}
        onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
      />
      {shown.length === 0 ? (
        <EmptyState message={t("list.noMatch")} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border-strong bg-card">
          <div
            aria-hidden
            className="hidden h-10 items-center gap-4 border-b border-border bg-wash px-4 text-xs/4.5 font-medium text-muted-foreground lg:flex"
          >
            <span className="flex-1">{t("list.eventColumn")}</span>
            <span className="w-50">{t("list.statusColumn")}</span>
            <span className="w-50">{t("list.occupancy")}</span>
            <span className="w-5" />
          </div>
          <ul>
            {pageItems.map((event) => (
              // The event that was just created keeps the selected surface (O02a).
              <li
                key={event.id}
                data-created={event.id === createdEventId || undefined}
                className={cn(
                  "border-b border-border last:border-b-0",
                  event.id === createdEventId && "bg-accent/60",
                )}
              >
                <EventRow
                  event={event}
                  hasOrganization={organizations.size > 1 && filters.organizationId === "all"}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      <Pagination
        {...pagination}
        onPageChange={pagination.setPage}
      />
    </section>
  )
}
