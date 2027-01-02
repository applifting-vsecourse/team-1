import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import type { EventChangeRequest } from "@/features/event-overview/api/changeRequests"
import { ChangeRequestReason } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestReason"
import type { ChangeRequestReview } from "@/features/event-overview/components/ChangeRequestsPanel/hooks/useChangeRequestReview"
import { requestSummary } from "@/features/event-overview/components/ChangeRequestsPanel/lib/change-requests"

/** Declining a request about terms: the reason goes to the applicant. */
export function DeclineChangeRequestDialog({
  request,
  review,
  isDecisionDisabled,
  hasCapacityError,
}: {
  request: EventChangeRequest
  review: ChangeRequestReview
  isDecisionDisabled: boolean
  hasCapacityError: boolean
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Dialog
      open={review.isDeclining}
      onOpenChange={(isOpen) => {
        if (!review.isPending) review.setDeclining(isOpen)
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:max-w-160 sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle>{t("changeRequests.reject")}</DialogTitle>
          <DialogDescription>
            {request.participantName} · {requestSummary(request, t)}
          </DialogDescription>
        </DialogHeader>
        <ChangeRequestReason
          value={review.reason}
          onChange={review.setReason}
        />
        <p className="text-sm text-muted-foreground">{t("changeRequests.reasonHint")}</p>
        {hasCapacityError && (
          <Alert variant="destructive">
            <AlertTitle>{t("capacity.loadFailed")}</AlertTitle>
            <AlertDescription>
              {t("changeRequests.retryCapacity", {
                back: t("changeRequests.backToRequest"),
                refresh: t("changeRequests.refresh"),
              })}
            </AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={review.isPending}
            onClick={() => review.setDeclining(false)}
          >
            {t("changeRequests.backToRequest")}
          </Button>
          <PendingButton
            isPending={review.pendingDecision === "reject"}
            variant="destructive"
            disabled={isDecisionDisabled}
            onClick={() => review.reject(request)}
          >
            {t("changeRequests.reject")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
