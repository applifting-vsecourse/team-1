import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { ListSkeleton } from "@/components/molecules/ListSkeleton"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { formatDateRange } from "@/lib/date"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermStatus } from "@/features/event-overview/api/termStatus"
import { ApplicationFilters } from "@/features/event-overview/components/ApplicationFilters/ApplicationFilters"
import { ApplicationRows } from "@/features/event-overview/components/ApplicationsList/ApplicationRows"
import { ApplicationsListFrame } from "@/features/event-overview/components/ApplicationsList/ApplicationsListFrame"
import { ApplicationsSearchField } from "@/features/event-overview/components/ApplicationsList/ApplicationsSearchField"
import { WaitlistRows } from "@/features/event-overview/components/WaitlistRows/WaitlistRows"
import { type useApplicationsData } from "@/features/event-overview/hooks/useApplicationsData"
import type { ApplicationSelection } from "@/features/event-overview/hooks/useApplicationSelection"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"
import type { SubstituteTaken } from "@/features/event-overview/lib/substitutes"

/** The list with its search and filters; the waitlist has rows of its own. */
export function ApplicationsList({
  eventId,
  isAutomatic,
  filters,
  data,
  selection,
  onFiltersChange,
  onDecide,
  onConfirmed,
  onTaken,
}: {
  eventId: string
  isAutomatic: boolean
  filters: ApplicationsSearch
  data: ReturnType<typeof useApplicationsData>
  selection: ApplicationSelection
  onFiltersChange: (filters: ApplicationsSearch) => void
  onDecide: (application: ListedApplication, status: TermStatus) => void
  onConfirmed: () => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const searchInput = useRef<HTMLInputElement>(null)
  const { query, terms, view, hasPayments, hasDocuments, paging } = data
  const { isWaitlist, substituteTerm } = view
  const clearFilters = () => {
    if (filters.term) selection.clear()
    onFiltersChange(view.clearedFilters)
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <ApplicationsSearchField
          inputRef={searchInput}
          value={filters.q}
          onChange={(q) => onFiltersChange({ ...filters, q })}
        />
        <ApplicationFilters
          hasPayments={hasPayments}
          hasDocuments={hasDocuments}
          onClear={clearFilters}
          filters={filters}
          terms={terms.map((term) => ({
            id: term.id,
            name: formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true }),
          }))}
          onChange={(next) => {
            if (next.term !== filters.term) selection.clear()
            onFiltersChange(next)
          }}
        />
      </div>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState
          title={t("applications.error")}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ApplicationsListFrame
          view={view}
          hasTermChoice={terms.length > 1}
          isTermFiltered={Boolean(filters.term)}
          isFetching={query.isFetching}
          paging={paging}
          selection={selection}
          onClear={() => {
            clearFilters()
            searchInput.current?.focus()
          }}
        >
          {isWaitlist ? (
            <WaitlistRows
              eventId={eventId}
              rows={paging.pageItems}
              terms={substituteTerm ? [substituteTerm] : terms}
              filters={filters}
              onConfirmed={onConfirmed}
              onTaken={onTaken}
            />
          ) : (
            <ApplicationRows
              applications={paging.pageItems}
              eventId={eventId}
              filters={filters}
              isAutomatic={isAutomatic}
              hasPayments={hasPayments}
              selection={selection}
              isCurrent={!query.isPlaceholderData}
              onDecide={onDecide}
            />
          )}
        </ApplicationsListFrame>
      )}
      {isWaitlist && (
        <Alert role="status">
          <AlertTitle className="line-clamp-none">{t("applications.waitlistNoteTitle")}</AlertTitle>
        </Alert>
      )}
    </>
  )
}
