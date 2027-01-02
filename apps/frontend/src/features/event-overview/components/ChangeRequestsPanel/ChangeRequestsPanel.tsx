import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

import { eventChangeRequestsQueryOptions } from "@/features/event-overview/api/changeRequests"
import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { ChangeRequestList } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestList"
import { ChangeRequestResult } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestResult"
import { ChangeRequestReviewDialog } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestReviewDialog"
import { useChangeRequestReview } from "@/features/event-overview/components/ChangeRequestsPanel/hooks/useChangeRequestReview"

// Figma (Design system v2): Žádosti ke schválení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-17950 (360 px: 28045-18304)
export function ChangeRequestsPanel({ eventId }: { eventId: string }) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery(eventChangeRequestsQueryOptions(eventId))
  const occupancy = useQuery(occupancyQueryOptions(eventId))
  const review = useChangeRequestReview(eventId, query.data)
  if (review.completed) {
    return (
      <ChangeRequestResult
        eventId={eventId}
        requestId={review.completed.id}
        applicationId={review.completed.applicationId}
        onBack={review.closeCompleted}
      />
    )
  }
  if (query.isPending) return <LoadingState />
  if (query.isError) {
    return (
      <ErrorState
        title={t("changeRequests.loadError")}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    )
  }
  const refresh = async () => {
    const [requests, places] = await Promise.all([query.refetch(), occupancy.refetch()])
    if (requests.isSuccess && places.isSuccess) review.clearError()
  }
  return (
    <section className="flex min-w-0 flex-col gap-4">
      {query.data.length === 0 ? (
        <Card className="p-6">
          <p>{t("changeRequests.empty")}</p>
        </Card>
      ) : (
        <ChangeRequestList
          requests={query.data}
          onReview={(item) => {
            if (item.kind === "TERMS" && item.requestedTermIds.length) void occupancy.refetch()
            review.open(item)
          }}
        />
      )}
      <ChangeRequestReviewDialog
        eventId={eventId}
        review={review}
        occupancy={occupancy.data?.terms}
        isRefreshing={query.isFetching || occupancy.isFetching}
        onRefresh={() => void refresh()}
      />
    </section>
  )
}
