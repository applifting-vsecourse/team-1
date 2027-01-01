import { useId, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { applicationKeys } from "@/lib/queryKeys"

import {
  decideChangeRequest,
  eventChangeRequestQueryOptions,
  type EventChangeRequest,
} from "@/features/event-overview/api/changeRequests"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"

export type ChangeRequestReview = ReturnType<typeof useChangeRequestReview>

/** The request open for a review, what the organizer reads and writes in it, and the decision. */
export function useChangeRequestReview(
  eventId: string,
  requests: EventChangeRequest[] | undefined,
) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const panelId = useId()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [reviewNumber, setReviewNumber] = useState(0)
  const request = requests?.find((item) => item.id === selectedId)
  const isHealth = request?.kind === "HEALTH"
  // The list carries no health notes: the detail loads them (and the server logs the view) when the dialog opens.
  const healthDetail = useQuery({
    ...eventChangeRequestQueryOptions(eventId, selectedId ?? "", `${panelId}-${reviewNumber}`),
    enabled: isHealth,
    refetchOnWindowFocus: false,
  })
  const [isDeclining, setDeclining] = useState(false)
  const [completed, setCompleted] = useState<EventChangeRequest | null>(null)
  const [reason, setReason] = useState("")
  const mutation = useMutation({
    mutationFn: ({
      request,
      decision,
      reason,
    }: {
      request: EventChangeRequest
      decision: "approve" | "reject"
      reason?: string
    }) => decideChangeRequest(eventId, request.id, decision, reason),
    onError: () => setDeclining(false),
    onSuccess: async (_data, variables) => {
      await client.invalidateQueries({ queryKey: overviewKeys.all() })
      await client.invalidateQueries({ queryKey: overviewKeys.occupancy(eventId) })
      const { request, decision } = variables
      if (request.kind === "TERMS" && decision === "approve") {
        await client.invalidateQueries({
          queryKey: applicationKeys.transport(request.applicationId, "organizer"),
        })
      }
      setDeclining(false)
      setSelectedId(null)
      setReason("")
      if (variables.request.kind === "TERMS") setCompleted(variables.request)
      notify.success(
        t(variables.decision === "approve" ? "changeRequests.approved" : "changeRequests.rejected"),
      )
    },
  })
  const failureCode = apiErrorCode(mutation.error)
  return {
    request,
    open: (item: EventChangeRequest) => {
      mutation.reset()
      setDeclining(false)
      setReviewNumber((number) => number + 1)
      setSelectedId(item.id)
      setReason("")
    },
    close: () => setSelectedId(null),
    healthDetail,
    // The decision is made on what is read: not while the notes are loading or failed to load.
    isHealthUnread: isHealth && !healthDetail.data,
    reason,
    setReason,
    isDeclining,
    setDeclining,
    approve: (item: EventChangeRequest) => mutation.mutate({ request: item, decision: "approve" }),
    reject: (item: EventChangeRequest) =>
      mutation.mutate({ request: item, decision: "reject", reason }),
    isPending: mutation.isPending,
    /** The decision on the open request that is being sent. */
    pendingDecision:
      mutation.isPending && mutation.variables.request.id === request?.id
        ? mutation.variables.decision
        : null,
    error: mutation.error,
    clearError: mutation.reset,
    isStale: failureCode === "CHANGE_REQUEST_NOT_PENDING",
    hasCapacityChanged: failureCode === "CAPACITY_EXCEEDED",
    /** The request whose terms were just decided: its result replaces the list. */
    completed: completed?.eventId === eventId ? completed : null,
    closeCompleted: () => setCompleted(null),
  }
}
