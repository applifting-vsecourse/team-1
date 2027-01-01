import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { EventChangeRequest } from "@/features/event-overview/api/changeRequests"
import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import {
  freePlaces,
  termLabels,
} from "@/features/event-overview/components/ChangeRequestsPanel/lib/change-requests"

/** The terms of a request: the current ones, the ones asked for, their free places and the price. */
export function ChangeRequestTerms({
  request,
  occupancy,
}: {
  request: EventChangeRequest
  /** The terms of the event; undefined until loaded. */
  occupancy: TermOccupancy[] | undefined
}) {
  const { t } = useTranslation("eventOverview")
  const requestedPlaces = request.requestedTermIds
    .filter((id) => !request.currentTermIds.includes(id))
    .map((id) => ({ id, free: freePlaces(occupancy, request.participantGender, id) }))
  return (
    <>
      <div>
        <p className="text-sm text-muted-foreground">{t("changeRequests.current")}</p>
        <p>{termLabels(request, request.currentTermIds)}</p>
      </div>
      <div>
        <p className="text-sm text-muted-foreground">{t("changeRequests.requested")}</p>
        <p>
          {request.requestedTermIds.length
            ? termLabels(request, request.requestedTermIds)
            : t("changeRequests.cancelAll")}
        </p>
      </div>
      {requestedPlaces.map(({ id, free }) => (
        <div key={id}>
          <p className="text-sm text-muted-foreground">
            {t("changeRequests.capacity", { term: termLabels(request, [id]) })}
          </p>
          <p>
            {free === undefined
              ? t("changeRequests.checkAtApproval")
              : `${t("changeRequests.freeBeds", { count: free })} · ${t("changeRequests.checkAtApproval")}`}
          </p>
        </div>
      ))}
      {request.requestedTermIds.length ? (
        <div>
          <p className="text-sm text-muted-foreground">{t("changeRequests.price")}</p>
          <p>
            {formatCzk(request.currentPriceCzk)} → {formatCzk(request.requestedPriceCzk)}
          </p>
        </div>
      ) : null}
      <p>
        {t(
          request.requestedTermIds.length
            ? "changeRequests.changeNote"
            : "changeRequests.cancelNote",
        )}
      </p>
    </>
  )
}
