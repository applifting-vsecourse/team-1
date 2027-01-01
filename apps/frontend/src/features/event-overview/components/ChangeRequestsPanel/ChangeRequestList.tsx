import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { opensDetail } from "@/lib/row-click"

import type { EventChangeRequest } from "@/features/event-overview/api/changeRequests"
import { requestCaption } from "@/features/event-overview/components/ChangeRequestsPanel/lib/change-requests"

/** The queue of the requests: what kind each one is and whose; the whole row opens the review. */
export function ChangeRequestList({
  requests,
  onReview,
}: {
  requests: EventChangeRequest[]
  onReview: (request: EventChangeRequest) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Card className="gap-0 divide-y overflow-hidden p-0">
      {requests.map((item) => (
        <div
          key={item.id}
          role="presentation"
          className="flex min-w-0 cursor-pointer items-center justify-between gap-3 px-4 py-2 hover:bg-muted"
          onClick={(event) => {
            if (opensDetail(event)) onReview(item)
          }}
        >
          <div className="min-w-0 wrap-anywhere">
            <h3 className="text-sm font-semibold">{item.participantName}</h3>
            <p className="text-sm text-muted-foreground">{requestCaption(item, t)}</p>
          </div>
          <Button
            variant="outline"
            size="lg"
            onClick={() => onReview(item)}
          >
            {t("changeRequests.review")}
          </Button>
        </div>
      ))}
    </Card>
  )
}
