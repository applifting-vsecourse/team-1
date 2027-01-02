import { useTranslation } from "react-i18next"

import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { formatCzk } from "@/lib/money"

import type { EventChangeRequest } from "@/features/event-overview/api/changeRequests"
import {
  termLabels,
  type requestedPlaces,
} from "@/features/event-overview/components/ChangeRequestsPanel/lib/change-requests"

/** The terms of a request: the current ones, the ones asked for, their free places and the price. */
export function ChangeRequestTerms({
  request,
  places,
  shouldShowNote,
}: {
  request: EventChangeRequest
  places: ReturnType<typeof requestedPlaces>
  shouldShowNote: boolean
}) {
  const { t } = useTranslation("eventOverview")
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
      {places.map(({ id, free, gender }) => (
        <div key={id}>
          <p className="text-sm text-muted-foreground">
            {t("changeRequests.capacity", {
              context: gender ?? undefined,
              term: termLabels(request, [id]),
            })}
          </p>
          <p className="flex items-center gap-1">
            {free === undefined ? (
              t("changeRequests.checkAtApproval")
            ) : (
              <>
                <span>
                  {t("changeRequests.freeBeds", { count: Math.max(0, free) })}
                  {free > 0 && ` · ${t("changeRequests.checkAtApproval")}`}
                </span>
                {/* Held also without the triangle, so the line wraps the same in both states.
                    A term over its capacity counts its free beds below zero. */}
                <span className="flex w-8 shrink-0">
                  <OverCapacityTooltip excess={-free} />
                </span>
              </>
            )}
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
      {shouldShowNote && (
        <p>
          {t(
            request.requestedTermIds.length
              ? "changeRequests.changeNote"
              : "changeRequests.cancelNote",
          )}
        </p>
      )}
    </>
  )
}
