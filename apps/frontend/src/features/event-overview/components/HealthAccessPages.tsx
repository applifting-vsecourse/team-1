import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

import { HEALTH_ACCESS_PAGE_SIZE } from "@/features/event-overview/api/healthAccessLog"
import { HealthAccessRows } from "@/features/event-overview/components/HealthAccessRows"
import { PaymentListPagination } from "@/features/event-overview/components/PaymentListPagination"
import type { useHealthAccessPages } from "@/features/event-overview/hooks/useHealthAccessPages"

/** The current page of the access records with its pagination, or why there is none. */
export function HealthAccessPages({
  page,
  changePage,
  data,
  isPending,
  isPlaceholderData,
  error,
  refetch,
  isRetry,
}: ReturnType<typeof useHealthAccessPages> & { isRetry: boolean }) {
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
    return (
      <Card className="p-4">
        <p className="text-sm text-muted-foreground">{t("healthAccess.empty")}</p>
      </Card>
    )
  }

  const pageCount = Math.ceil(data.total / HEALTH_ACCESS_PAGE_SIZE)

  return (
    <Card className="gap-0 overflow-hidden p-0">
      {/* The previous rows stay in the query only to keep the pagination; never show them as the new page. */}
      {isPlaceholderData ? <LoadingState /> : <HealthAccessRows items={data.items} />}
      <PaymentListPagination
        className="border-t border-border p-4 md:px-4"
        page={page}
        pageCount={pageCount}
        pageSize={HEALTH_ACCESS_PAGE_SIZE}
        total={data.total}
        onPageChange={changePage}
      />
    </Card>
  )
}
