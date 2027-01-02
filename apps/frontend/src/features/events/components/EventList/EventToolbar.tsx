import { useTranslation } from "react-i18next"

import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"

import {
  STATUS_FILTERS,
  type EventFilters,
} from "@/features/events/components/EventList/lib/filter-events"

import { ActiveOrganizationFilter } from "./ActiveOrganizationFilter"
import { EventFiltersSheet } from "./EventFiltersSheet"
import { EventSearch } from "./EventSearch"
import { OrganizationFilter } from "./OrganizationFilter"

/** Name, organization and status of the events to show. */
export function EventToolbar({
  organizations,
  filters,
  onChange,
}: {
  organizations: Map<string, string>
  filters: EventFilters
  onChange: (patch: Partial<EventFilters>) => void
}) {
  const { t } = useTranslation("events")
  const { query, status, organizationId } = filters
  // An organizer in one organization has nothing to filter by: no organization filter then.
  const hasOrganizationFilter = organizations.size > 1
  const changeOrganization = (next: string) => onChange({ organizationId: next })
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
      {/* Below lg the search and the filter icon share one row; the status segment gets its own. */}
      <div className="flex min-w-0 items-center gap-2 lg:w-80">
        <EventSearch
          value={query}
          onChange={(next) => onChange({ query: next })}
        />
        {hasOrganizationFilter ? (
          <EventFiltersSheet
            organizations={organizations}
            organizationId={organizationId}
            onOrganizationChange={changeOrganization}
            className="lg:hidden"
          />
        ) : null}
      </div>
      {hasOrganizationFilter ? (
        <OrganizationFilter
          organizations={organizations}
          organizationId={organizationId}
          onChange={changeOrganization}
        />
      ) : null}
      {/* Figma (Design system v2): F5 / Events / Filtry seznamu akcí · Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15376-98 (component 27893-4901) */}
      <ViewToggleGroup
        className="lg:ml-auto"
        aria-label={t("list.statusFilter")}
        value={status}
        onValueChange={(value) => {
          const next = STATUS_FILTERS.find((option) => option === value)
          if (next) onChange({ status: next })
        }}
      >
        {STATUS_FILTERS.map((option) => (
          <ViewToggleGroupItem
            key={option}
            value={option}
          >
            {t(`list.segment.${option}`)}
          </ViewToggleGroupItem>
        ))}
      </ViewToggleGroup>
      {organizationId === "all" ? null : (
        <ActiveOrganizationFilter
          name={organizations.get(organizationId)}
          onRemove={() => changeOrganization("all")}
        />
      )}
    </div>
  )
}
