import { useQuery } from "@tanstack/react-query"

import { useEventModules } from "@/lib/event-modules"

import { applicationsQueryOptions } from "@/features/event-overview/api/applications"
import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { useApplicationsPaging } from "@/features/event-overview/hooks/useApplicationsPaging"
import { useApplicationsSpreadsheetExport } from "@/features/event-overview/hooks/useApplicationsSpreadsheetExport"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"
import { applicationsView } from "@/features/event-overview/lib/applications-view"

/** The applications the filters choose: loaded, in the order of the view, by pages and to export. */
export function useApplicationsData({
  eventId,
  isAutomatic,
  filters,
  urlPage,
  onFiltersChange,
}: {
  eventId: string
  isAutomatic: boolean
  filters: ApplicationsSearch
  /** The page in the URL: 1-based, absent for the first. */
  urlPage: number | undefined
  onFiltersChange: (filters: ApplicationsSearch, options: { isPush: boolean }) => void
}) {
  const query = useQuery(applicationsQueryOptions(eventId, filters))
  const { payments: hasPayments, documentsLogistics: hasDocuments } = useEventModules(eventId)
  const occupancy = useQuery(occupancyQueryOptions(eventId))
  const terms = occupancy.data?.terms ?? []
  const view = applicationsView(filters, terms, isAutomatic)
  // The general list arrives newest first, with the application number breaking ties.
  const orderedRows = view.automaticTerm ? query.data?.toReversed() : query.data
  const paging = useApplicationsPaging({
    applications: orderedRows,
    urlPage,
    onPageChange: (page, options) => onFiltersChange({ ...filters, page }, options),
  })
  const spreadsheet = useApplicationsSpreadsheetExport(
    orderedRows,
    query.isPlaceholderData || query.isError,
    hasPayments,
  )
  return { query, occupancy, terms, view, hasPayments, hasDocuments, paging, spreadsheet }
}
