import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Pagination } from "@/components/molecules/Pagination"

import { ApplicationsEmpty } from "@/features/event-overview/components/ApplicationsList/ApplicationsEmpty"
import { ApplicationsEmptyIndividual } from "@/features/event-overview/components/ApplicationsList/ApplicationsEmptyIndividual"
import { ApplicationsSelectAll } from "@/features/event-overview/components/ApplicationsList/ApplicationsSelectAll"
import { BulkSelectionBar } from "@/features/event-overview/components/BulkSelectionBar"
import type { ApplicationSelection } from "@/features/event-overview/hooks/useApplicationSelection"
import { type useApplicationsPaging } from "@/features/event-overview/hooks/useApplicationsPaging"
import { useIsMobileLayout } from "@/features/event-overview/hooks/useIsMobileLayout"
import type { ApplicationsView } from "@/features/event-overview/lib/applications-view"

/** The frame of the list: its count and order, the selection for a bulk decision and the pages. */
export function ApplicationsListFrame({
  view,
  hasTermChoice,
  isFetching,
  paging,
  selection,
  isTermFiltered,
  onClear,
  children,
}: {
  view: ApplicationsView
  /** The event has more terms, so deciding in bulk needs one chosen. */
  hasTermChoice: boolean
  isTermFiltered: boolean
  isFetching: boolean
  paging: ReturnType<typeof useApplicationsPaging>
  selection: ApplicationSelection
  onClear: () => void
  /** The rows of the page. */
  children: ReactNode
}) {
  const { t } = useTranslation("eventOverview")
  const isMobile = useIsMobileLayout()
  const { total } = paging
  const { isQueue, isWaitlist, automaticTerm, bulkTerm } = view
  const bar = {
    count: selection.selected.length,
    onEvaluate: () => selection.decide("EVALUATE"),
    onReject: () => selection.decide("REJECT"),
  }
  return (
    <section
      aria-busy={isFetching}
      className="flex flex-col gap-4 md:rounded-lg md:border md:border-border-strong md:bg-card md:p-6"
    >
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="text-lg font-semibold">{t("applications.count", { count: total })}</h2>
        <p className="text-sm text-muted-foreground">
          {t(
            isQueue || automaticTerm
              ? "applications.sortQueue"
              : isWaitlist && isTermFiltered
                ? "applications.sortWaitlist"
                : "applications.sort",
          )}
        </p>
      </div>
      {isQueue && !bulkTerm && hasTermChoice && total > 0 && (
        <p className="text-sm text-muted-foreground">{t("bulk.chooseTerm")}</p>
      )}
      {bulkTerm && total > 0 && (
        <ApplicationsSelectAll
          count={total}
          selection={selection}
        />
      )}
      {!isMobile && bar.count > 0 && <BulkSelectionBar {...bar} />}
      {total === 0 && view.isOnlyIndividual && !isQueue ? (
        <ApplicationsEmptyIndividual onClear={onClear} />
      ) : total === 0 ? (
        <ApplicationsEmpty
          view={view}
          onClear={onClear}
        />
      ) : (
        <>
          {children}
          <Pagination
            page={paging.page}
            pageCount={paging.pageCount}
            pageSize={paging.pageSize}
            total={total}
            onPageChange={paging.setPage}
          />
          {isMobile && bar.count > 0 && <BulkSelectionBar {...bar} />}
        </>
      )}
    </section>
  )
}
