import { useRef } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useApplicationListLink } from "@/lib/application-detail-link"
import { cn } from "@/lib/utils"

import type { EventOccupancy } from "@/features/event-overview/api/occupancy"
import { ChangeRequestHealth } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestHealth"
import { ChangeRequestReason } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestReason"
import { ChangeRequestTerms } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestTerms"
import { DeclineChangeRequestDialog } from "@/features/event-overview/components/ChangeRequestsPanel/DeclineChangeRequestDialog"
import type { ChangeRequestReview } from "@/features/event-overview/components/ChangeRequestsPanel/hooks/useChangeRequestReview"
import {
  requestCaption,
  reviewCapacity,
} from "@/features/event-overview/components/ChangeRequestsPanel/lib/change-requests"

// Figma (Design system v2): Žádosti · posouzení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28138-40480 (360 px: 28138-40636)
export function ChangeRequestReviewDialog({
  eventId,
  review,
  occupancy,
  isRefreshing,
  onRefresh,
}: {
  eventId: string
  review: ChangeRequestReview
  occupancy: UseQueryResult<EventOccupancy>
  isRefreshing: boolean
  /** Loads the request and the places again after a decision that could not be made. */
  onRefresh: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const detailLink = useApplicationListLink(eventId, "requests")
  const titleRef = useRef<HTMLHeadingElement>(null)
  const { request, healthDetail, isStale, hasCapacityChanged, isHealthUnread, isPending } = review
  const { state, places } = reviewCapacity(request, occupancy, hasCapacityChanged)
  const isDecisionDisabled = isPending || isHealthUnread || state === "loading" || state === "error"
  const errorMessage =
    state === "error"
      ? t("capacity.loadFailed")
      : review.error && !hasCapacityChanged
        ? review.error.message
        : state === "full"
          ? t("changeRequests.full")
          : null
  return (
    <Dialog
      open={Boolean(request)}
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) review.close()
      }}
    >
      {request ? (
        <DialogContent
          className={cn(
            "max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto p-6 text-sm sm:max-w-160",
            request.kind === "HEALTH" && "print:hidden",
          )}
          onOpenAutoFocus={(event) => {
            if (request.kind === "HEALTH") return
            // The over-capacity triangle stands first and focusing it would open its tooltip. The
            // title is in sight however long the request is; the link at the end may not be.
            event.preventDefault()
            titleRef.current?.focus()
          }}
        >
          <DialogHeader className="text-left">
            <DialogTitle
              ref={titleRef}
              tabIndex={-1}
              className="text-2xl"
            >
              {t("changeRequests.reviewTitle", { name: request.participantName })}
            </DialogTitle>
            <DialogDescription>{requestCaption(request, t)}</DialogDescription>
          </DialogHeader>
          {request.kind !== "HEALTH" ? (
            <ChangeRequestTerms
              request={request}
              shouldShowNote={state === "ready"}
              places={places}
            />
          ) : healthDetail.data ? (
            <ChangeRequestHealth detail={healthDetail.data} />
          ) : healthDetail.error ? (
            <ErrorState
              title={t("changeRequests.healthLoadFailed")}
              error={healthDetail.error}
              onRetry={() => void healthDetail.refetch()}
            />
          ) : (
            <LoadingState />
          )}
          {request.kind === "HEALTH" && (
            <ChangeRequestReason
              value={review.reason}
              onChange={review.setReason}
            />
          )}
          {state === "loading" ? (
            <LoadingState />
          ) : errorMessage ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}
          <Link
            {...detailLink(request.applicationId)}
            className="self-start text-link underline"
          >
            {t("applications.applicationDetail")}
          </Link>
          <div className="flex flex-col gap-2">
            {!isStale && (
              <div className="grid gap-3 sm:grid-cols-2">
                <PendingButton
                  isPending={review.pendingDecision === "approve"}
                  className="sm:order-2"
                  disabled={
                    isDecisionDisabled || state === "full" || (places.length > 0 && isRefreshing)
                  }
                  onClick={() => review.approve(request)}
                >
                  {t("changeRequests.approve")}
                </PendingButton>
                <PendingButton
                  isPending={review.pendingDecision === "reject"}
                  variant="outline"
                  disabled={isDecisionDisabled}
                  onClick={() =>
                    request.kind === "HEALTH" ? review.reject(request) : review.setDeclining(true)
                  }
                >
                  {t("changeRequests.reject")}
                </PendingButton>
              </div>
            )}
            {(isStale || state === "full" || state === "error") && (
              <Button
                type="button"
                disabled={isRefreshing}
                onClick={onRefresh}
              >
                {t("changeRequests.refresh")}
              </Button>
            )}
            <Button
              variant="outline"
              size="lg"
              disabled={isPending}
              onClick={() => review.close()}
            >
              {t("changeRequests.back")}
            </Button>
          </div>
          {request.kind !== "HEALTH" && (
            <DeclineChangeRequestDialog
              request={request}
              review={review}
              isDecisionDisabled={isDecisionDisabled}
              hasCapacityError={state === "error"}
            />
          )}
        </DialogContent>
      ) : null}
    </Dialog>
  )
}
