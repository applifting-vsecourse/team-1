import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

import { HEALTH_ACCESS_PAGE_SIZE } from "@/features/event-overview/api/healthAccessLog"
import { HealthAccessRows } from "@/features/event-overview/components/HealthAccessRows"
import { RecordPages } from "@/features/event-overview/components/RecordPages"
import type { useHealthAccessPages } from "@/features/event-overview/hooks/useHealthAccessPages"

export function HealthAccessPages({
  page,
  changePage,
  data,
  isAwaitingFirstPage,
  isPending,
  isPlaceholderData,
  error,
  refetch,
  isRetry,
  layout = "page",
}: ReturnType<typeof useHealthAccessPages> & { isRetry: boolean; layout?: "page" | "dialog" }) {
  const { t } = useTranslation("eventOverview")
  if (isPending || isRetry) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("healthAccess.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  if (data.total === 0) {
    const empty = <p className="text-sm text-muted-foreground">{t("healthAccess.empty")}</p>
    return layout === "dialog" ? empty : <Card className="p-4">{empty}</Card>
  }

  return (
    // The previous rows stay in the query only to keep the pagination; never show them as the new page.
    <RecordPages
      page={page}
      pageSize={HEALTH_ACCESS_PAGE_SIZE}
      total={data.total}
      onPageChange={changePage}
      isPageLoading={isPlaceholderData}
      isPaginationDisabled={isAwaitingFirstPage}
      layout={layout}
    >
      <HealthAccessRows
        items={data.items}
        layout={layout}
      />
    </RecordPages>
  )
}
