import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { ExpandableRow } from "@/components/molecules/ExpandableRow"
import { LoadingState } from "@/components/molecules/LoadingState"
import { LogEntryList } from "@/components/molecules/LogEntryList"
import { Button } from "@/components/ui/button"
import { formatDateTime } from "@/lib/date"
import { termTitle } from "@/lib/term-label"

import type {
  HealthAccessEntry,
  HealthAccessPage,
} from "@/features/event-overview/api/healthAccessLog"

/**
 * A row of the participant's section: who viewed, printed, exported, entered or changed the health and meal
 * restrictions of this application, newest first, ten at a time. The record says what was done, never the data.
 */
// Figma (Design system v2): Přístupy ke zdravotním údajům · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-286458 (360 px: node-id=28351-286897; empty: node-id=28351-289198, 360 px: node-id=28351-289623)
export function HealthAccessLog({
  query: { data, isPending, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage },
}: {
  query: UseInfiniteQueryResult<InfiniteData<HealthAccessPage>>
}) {
  const { t } = useTranslation("eventOverview")
  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("healthAccess.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }

  const entries = data.pages.flatMap((page) => page.items)
  const total = data.pages[0]?.total ?? 0
  const describe = (entry: HealthAccessEntry): string =>
    t("healthAccess.entry", {
      kind: t(`healthAccess.kind.${entry.kind}`),
      subject:
        entry.subject === "KITCHEN_SUMMARY"
          ? entry.term
            ? t("healthAccess.subject.KITCHEN_SUMMARY_TERM", { term: termTitle(entry.term) })
            : t("healthAccess.subject.KITCHEN_SUMMARY")
          : t(`healthAccess.subject.${entry.subject}`),
    })

  return (
    <ExpandableRow
      title={t("healthAccess.title")}
      description={t("healthAccess.count", { count: total })}
    >
      {entries.length === 0 ? (
        <p className="pt-3 text-sm text-muted-foreground">{t("healthAccess.empty")}</p>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <LogEntryList
            className="pt-3"
            whatClassName="text-sm"
            entries={entries.map((entry) => ({
              id: entry.id,
              what: describe(entry),
              meta: t("history.entry", { date: formatDateTime(entry.at), who: entry.author }),
            }))}
          />
          {hasNextPage ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              {t("healthAccess.more")}
            </Button>
          ) : null}
        </div>
      )}
    </ExpandableRow>
  )
}
