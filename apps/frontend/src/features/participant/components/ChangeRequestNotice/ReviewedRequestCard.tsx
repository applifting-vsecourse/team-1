import { useTranslation } from "react-i18next"

import { DetailItem } from "@/components/molecules/DetailItem"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { formatDateTime } from "@/lib/date"

import type { ChangeRequest } from "@/features/participant/api/changeRequests"
import {
  describeRequest,
  termLabels,
} from "@/features/participant/components/ChangeRequestNotice/lib/change-request"

/** A request the organizer has approved or rejected. */
export function ReviewedRequestCard({
  request,
}: {
  request: ChangeRequest & { status: Exclude<ChangeRequest["status"], "PENDING"> }
}) {
  const { t } = useTranslation("participant")
  const { removedIds, addedIds, isCancel, isWholeApplication } = describeRequest(request)
  const outcome = (
    <>
      <p>{t(`request.message.${request.status}.${isCancel ? "cancel" : "change"}`)}</p>
      {request.status === "REJECTED" && request.rejectionReason ? (
        <DetailItem label={t("request.reason")}>{request.rejectionReason}</DetailItem>
      ) : null}
    </>
  )
  return (
    <Card
      className="gap-4 p-4 sm:p-6"
      aria-live="polite"
    >
      <h2 className="text-xl font-semibold tracking-tight">
        {t(isCancel ? "request.cancelTitle" : "request.changeTitle")}
      </h2>
      <Badge
        variant={request.status === "APPROVED" ? "positive" : "danger"}
        className="self-start"
      >
        {t(`request.status.${request.status}`)}
      </Badge>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>{t("request.createdDate", { date: formatDateTime(request.createdAt) })}</span>
        {request.reviewedAt && (
          <span>{t("request.reviewedDate", { date: formatDateTime(request.reviewedAt) })}</span>
        )}
      </div>
      {isCancel ? (
        <div className="flex flex-col gap-3 border-t pt-4">
          <DetailItem label={t("request.request")}>
            {isWholeApplication
              ? t("request.wholeApplication", { count: request.currentTermIds.length })
              : t("request.onlyTerms", { terms: termLabels(request, removedIds) })}
          </DetailItem>
          {outcome}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {removedIds.length > 0 ? (
            <DetailItem label={t("request.current")}>{termLabels(request, removedIds)}</DetailItem>
          ) : null}
          <DetailItem label={t("request.requested")}>{termLabels(request, addedIds)}</DetailItem>
        </div>
      )}
      {isCancel ? null : outcome}
    </Card>
  )
}
