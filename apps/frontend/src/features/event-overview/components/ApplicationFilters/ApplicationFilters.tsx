import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { ApplicationFilterChip } from "@/features/event-overview/components/ApplicationFilters/ApplicationFilterChip"
import { ApplicationFilterFields } from "@/features/event-overview/components/ApplicationFilters/ApplicationFilterFields"
import { ApplicationFilterSheet } from "@/features/event-overview/components/ApplicationFilters/ApplicationFilterSheet"
import {
  activeApplicationFilters,
  applicationFilterOptions,
  withoutFilter,
} from "@/features/event-overview/components/ApplicationFilters/lib/application-filters"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

// Figma v2: US-52 filters · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15628-3232; mobile sheet 18186-20765
export function ApplicationFilters({
  filters,
  terms,
  onChange,
  onClear,
  hasPayments,
  hasDocuments,
}: {
  hasPayments: boolean
  hasDocuments: boolean
  filters: ApplicationsSearch
  terms: { id: string; name: string }[]
  onChange: (filters: ApplicationsSearch) => void
  onClear: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const options = applicationFilterOptions({ t, filters, terms, hasPayments, hasDocuments })
  const active = activeApplicationFilters(options, filters)
  const gender = filters.gender
    ? t(filters.gender === "FEMALE" ? "applications.female" : "applications.male")
    : undefined
  const activeCount = active.length + (gender ? 1 : 0)
  const canClear = activeCount > 0 || Boolean(filters.q)
  const remove = (key: keyof ApplicationsSearch) => onChange(withoutFilter(filters, key))
  return (
    // Part of the toolbar row with the search: below lg an icon button next to it, from lg the filters inline.
    <div className="contents">
      <div className="hidden flex-wrap gap-2 lg:flex">
        <ApplicationFilterFields
          options={options}
          filters={filters}
          onChange={onChange}
          idPrefix="desktop"
        />
      </div>
      <ApplicationFilterSheet
        options={options}
        filters={filters}
        activeCount={activeCount}
        canClear={canClear}
        onChange={onChange}
        onClear={onClear}
      />
      {activeCount > 0 && (
        <div
          className="flex basis-full flex-wrap gap-2 lg:hidden"
          role="group"
          aria-label={t("applications.activeFilters")}
        >
          {active.map((filter) => (
            <ApplicationFilterChip
              key={filter.key}
              name={filter.name}
              className="h-auto min-h-control max-w-full"
              onRemove={() => remove(filter.key)}
            />
          ))}
          {gender && (
            <ApplicationFilterChip
              name={gender}
              onRemove={() => remove("gender")}
            />
          )}
        </div>
      )}
      {gender && (
        <ApplicationFilterChip
          name={gender}
          className="hidden lg:inline-flex"
          onRemove={() => remove("gender")}
        />
      )}
      {canClear && (
        <Button
          variant="ghost"
          size="icon-lg"
          className="hidden shrink-0 lg:inline-flex"
          aria-label={t("applications.clear")}
          title={t("applications.clear")}
          onClick={onClear}
        >
          <X
            className="size-5"
            aria-hidden="true"
          />
        </Button>
      )}
    </div>
  )
}
