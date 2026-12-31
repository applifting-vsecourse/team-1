import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

import { HEALTH_ACCESS_PAGE_SIZE } from "@/features/event-overview/api/healthAccessLog"
import { HealthAccessRows } from "@/features/event-overview/components/HealthAccessRows"
import { PaymentListPagination } from "@/features/event-overview/components/PaymentListPagination"
import { useHealthAccessPages } from "@/features/event-overview/hooks/useHealthAccessPages"

/**
 * Who viewed, printed, exported, entered or changed the health and meal restrictions of one application,
 * newest first. The record says what was done, never the data.
 */
// Figma (Design system v2): Přístupy ke zdravotním údajům · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28460-65850 (360 px: node-id=28460-66522; empty: node-id=28461-65581, 360 px: node-id=28461-65839)
export function HealthAccessLog({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("eventOverview")
  const { page, changePage, data, isPending, isPlaceholderData, error, refetch } =
    useHealthAccessPages(applicationId)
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
