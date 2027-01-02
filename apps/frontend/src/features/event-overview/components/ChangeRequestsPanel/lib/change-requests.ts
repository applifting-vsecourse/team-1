import type { UseQueryResult } from "@tanstack/react-query"
import type { TFunction } from "i18next"

import { formatDate, formatDateRange } from "@/lib/date"

import type { EventChangeRequest } from "@/features/event-overview/api/changeRequests"
import type { EventOccupancy, TermOccupancy } from "@/features/event-overview/api/occupancy"

/** The dates of the given terms of a request, in one line. */
export const termLabels = (request: EventChangeRequest, ids: string[]) =>
  ids
    .map((id) => {
      const term = request.terms.find((term) => term.id === id)
      return term ? formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true }) : ""
    })
    .filter(Boolean)
    .join(", ")

/** Free places for the participant of a request: of their gender when the term's rooms are gendered. */
export function requestedPlaces(
  request: EventChangeRequest,
  occupancy: TermOccupancy[] | undefined,
) {
  return request.requestedTermIds
    .filter((id) => !request.currentTermIds.includes(id))
    .map((id) => {
      const term = occupancy?.find((item) => item.id === id)
      const gender = term?.byGender ? request.participantGender : null
      return { id, gender, free: gender ? term?.byGender?.[gender].free : term?.free }
    })
}

export function reviewCapacity(
  request: EventChangeRequest | undefined,
  occupancy: Pick<UseQueryResult<EventOccupancy>, "data" | "fetchStatus" | "status">,
  hasCapacityChanged: boolean,
): { state: "ready" | "loading" | "error" | "full"; places: ReturnType<typeof requestedPlaces> } {
  const places = request?.kind === "TERMS" ? requestedPlaces(request, occupancy.data?.terms) : []
  if (!places.length) return { state: "ready", places }
  // A refetch can leave the previous counts in the cache even when it fails.
  if (occupancy.fetchStatus === "fetching") return { state: "loading", places: [] }
  if (occupancy.fetchStatus === "paused" || occupancy.status !== "success") {
    return { state: "error", places: [] }
  }
  // After a capacity conflict the last count can still claim the bed is free.
  if (hasCapacityChanged) return { state: "full", places: [] }
  const isFull = places.some(({ free }) => free !== undefined && free <= 0)
  return { state: isFull ? "full" : "ready", places }
}

/** What a request asks for, with its terms. */
export const requestSummary = (request: EventChangeRequest, t: TFunction<"eventOverview">) =>
  request.kind === "HEALTH"
    ? t("changeRequests.healthSummary")
    : request.requestedTermIds.length === 0
      ? t("changeRequests.cancelSummary", { current: termLabels(request, request.currentTermIds) })
      : t("changeRequests.changeSummary", {
          current: termLabels(request, request.currentTermIds),
          requested: termLabels(request, request.requestedTermIds),
        })

const requestType = (request: EventChangeRequest, t: TFunction<"eventOverview">) =>
  request.kind === "HEALTH"
    ? t("changeRequests.healthSummary")
    : t(
        request.requestedTermIds.length === 0
          ? "changeRequests.cancelType"
          : "changeRequests.changeType",
      )

/** The kind of a request and when it was sent. */
export const requestCaption = (request: EventChangeRequest, t: TFunction<"eventOverview">) =>
  `${requestType(request, t)} · ${t("changeRequests.submittedCompact", { date: formatDate(request.createdAt) })}`
