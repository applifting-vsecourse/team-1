import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"

import {
  applicationHistoryQueryOptions,
  HISTORY_PAGE_SIZE,
  type HistoryEntry,
} from "@/features/event-overview/api/applicationHistory"
import { RecordPages } from "@/features/event-overview/components/RecordPages"
import { RecordRows } from "@/features/event-overview/components/RecordRows"
import { usePinnedPages } from "@/features/event-overview/hooks/usePinnedPages"
import { describeHistoryEntry } from "@/features/event-overview/lib/describe-history-entry"

/**
 * Every change of the application with its time, author and what changed — the creation, the status in a term, the recorded
 * payments and the edits of the details, newest first. The server decides what the history holds.
 */
// Figma (Design system v2): Historie změn · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-81132 (360 px: node-id=28474-82300)
export function ApplicationHistoryLog({
  applicationId,
  subtitle,
}: {
  applicationId: string
  /** Whose history this is; shown only while the records themselves may be. */
  subtitle: ReactNode
}) {
  const { t } = useTranslation("eventOverview")
  const pages = usePinnedPages((page, upTo) =>
    applicationHistoryQueryOptions(applicationId, page, upTo),
  )
  const { data, error, isPlaceholderData } = pages
  // A retry after an error has no data of its own, so the page left behind returns as a placeholder.
  const isRetry = isPlaceholderData && pages.errorUpdateCount > 0

  const who = (entry: HistoryEntry): string | null => {
    // Nobody means the system, except where an organizer acted and is not known.
    const isUnknownOrganizer =
      entry.kind === "PAYMENT_CANCELLED" ||
      (entry.kind === "APPLICATION_CREATED" && entry.createdByOrganizer)
    return entry.author ?? (isUnknownOrganizer ? null : t("history.system"))
  }

  return (
    <>
      <SectionHeader
        title={t("history.title")}
        description={data && !error && !isRetry ? subtitle : undefined}
      />
      {error ? (
        <ErrorState
          title={t("history.errorTitle")}
          error={error}
          onRetry={() => void pages.refetch()}
        />
      ) : !data || isRetry ? (
        <LoadingState />
      ) : (
        <RecordPages
          page={pages.page}
          pageSize={HISTORY_PAGE_SIZE}
          total={data.total}
          onPageChange={pages.changePage}
          isPageLoading={isPlaceholderData}
          isPaginationDisabled={pages.isAwaitingFirstPage}
        >
          <RecordRows
            rows={data.items.map((entry) => ({
              id: entry.id,
              at: entry.at,
              what: describeHistoryEntry(entry, t),
              who: who(entry),
            }))}
          />
        </RecordPages>
      )}
    </>
  )
}
