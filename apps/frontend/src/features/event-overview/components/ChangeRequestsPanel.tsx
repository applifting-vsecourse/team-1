import { useId, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { apiErrorCode } from "@/lib/api-client"
import { useApplicationListLink } from "@/lib/application-detail-link"
import { formatDate, formatDateRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { applicationKeys } from "@/lib/queryKeys"
import { opensDetail } from "@/lib/row-click"
import { cn } from "@/lib/utils"

import {
  decideChangeRequest,
  eventChangeRequestQueryOptions,
  eventChangeRequestsQueryOptions,
  type EventChangeRequest,
} from "@/features/event-overview/api/changeRequests"
import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { ChangeRequestResult } from "@/features/event-overview/components/ChangeRequestResult"

const termLabels = (request: EventChangeRequest, ids: string[]) =>
  ids
    .map((id) => {
      const term = request.terms.find((term) => term.id === id)
      return term ? formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true }) : ""
    })
    .filter(Boolean)
    .join(", ")

// Figma (Design system v2): Žádosti ke schválení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-17950 (360 px: 28045-18304)
// Figma (Design system v2): Žádosti · posouzení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28138-40480 (360 px: 28138-40636)
export function ChangeRequestsPanel({ eventId }: { eventId: string }) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery(eventChangeRequestsQueryOptions(eventId))
  const occupancy = useQuery(occupancyQueryOptions(eventId))
  const client = useQueryClient()
  const detailLink = useApplicationListLink(eventId, "requests")
  const panelId = useId()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [reviewNumber, setReviewNumber] = useState(0)
  const selectedKind = query.data?.find((item) => item.id === selectedId)?.kind
  // The list carries no health notes: the detail loads them (and the server logs the view) when the dialog opens.
  const healthDetail = useQuery({
    ...eventChangeRequestQueryOptions(eventId, selectedId ?? "", `${panelId}-${reviewNumber}`),
    enabled: selectedKind === "HEALTH",
    refetchOnWindowFocus: false,
  })
  // The decision is made on what is read: not while the notes are loading or failed to load.
  const isHealthUnread = selectedKind === "HEALTH" && !healthDetail.data
  const [isDeclining, setDeclining] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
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
  if (completed?.eventId === eventId) {
    return (
      <ChangeRequestResult
        eventId={eventId}
        requestId={completed.id}
        applicationId={completed.applicationId}
        onBack={() => setCompleted(null)}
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
  const failureCode = apiErrorCode(mutation.error)
  const isStale = failureCode === "CHANGE_REQUEST_NOT_PENDING"
  const hasCapacityChanged = failureCode === "CAPACITY_EXCEEDED"
  const request = query.data.find((item) => item.id === selectedId)
  const summary = (item: EventChangeRequest) =>
    item.kind === "HEALTH"
      ? t("changeRequests.healthSummary")
      : item.requestedTermIds.length === 0
        ? t("changeRequests.cancelSummary", { current: termLabels(item, item.currentTermIds) })
        : t("changeRequests.changeSummary", {
            current: termLabels(item, item.currentTermIds),
            requested: termLabels(item, item.requestedTermIds),
          })
  // The row in the queue: what kind of request (muted label) and what it asks for.
  const requestType = (item: EventChangeRequest) =>
    item.kind === "HEALTH"
      ? t("changeRequests.healthSummary")
      : t(
          item.requestedTermIds.length === 0
            ? "changeRequests.cancelType"
            : "changeRequests.changeType",
        )
  const caption = (item: EventChangeRequest) =>
    `${requestType(item)} · ${t("changeRequests.submittedCompact", { date: formatDate(item.createdAt) })}`
  const review = (item: EventChangeRequest) => {
    mutation.reset()
    setDeclining(false)
    setReviewNumber((number) => number + 1)
    setSelectedId(item.id)
    setReason("")
  }
  const freePlaces = (item: EventChangeRequest, termId: string) => {
    const term = occupancy.data?.terms.find((term) => term.id === termId)
    return term?.byGender ? term.byGender[item.participantGender].free : term?.free
  }
  const reasonField = (
    <div className="flex flex-col gap-2">
      <Label htmlFor="change-request-reason">{t("changeRequests.reason")}</Label>
      <Textarea
        id="change-request-reason"
        className="min-h-32 rounded-xl shadow-none"
        value={reason}
        maxLength={1000}
        placeholder={t("changeRequests.reasonPlaceholder")}
        onChange={(event) => setReason(event.target.value)}
      />
    </div>
  )
  return (
    <section className="flex min-w-0 flex-col gap-4">
      {query.data.length === 0 ? (
        <Card className="p-6">
          <p>{t("changeRequests.empty")}</p>
        </Card>
      ) : (
        <Card className="gap-0 divide-y overflow-hidden p-0">
          {query.data.map((item) => (
            <div
              key={item.id}
              role="presentation"
              className="flex min-w-0 cursor-pointer items-center justify-between gap-3 px-4 py-2 hover:bg-muted"
              onClick={(event) => {
                if (opensDetail(event)) review(item)
              }}
            >
              <div className="min-w-0 wrap-anywhere">
                <h3 className="text-sm font-semibold">{item.participantName}</h3>
                <p className="text-sm text-muted-foreground">{caption(item)}</p>
              </div>
              <Button
                variant="outline"
                size="lg"
                onClick={() => review(item)}
              >
                {t("changeRequests.review")}
              </Button>
            </div>
          ))}
        </Card>
      )}
      <Dialog
        open={Boolean(request)}
        onOpenChange={(isOpen) => {
          if (!isOpen && !mutation.isPending) setSelectedId(null)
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
              <DialogDescription>{caption(request)}</DialogDescription>
            </DialogHeader>
            {request.kind === "HEALTH" && !healthDetail.data ? (
              healthDetail.error ? (
                <ErrorState
                  title={t("changeRequests.healthLoadFailed")}
                  error={healthDetail.error}
                  onRetry={() => void healthDetail.refetch()}
                />
              ) : (
                <LoadingState />
              )
            ) : request.kind === "HEALTH" ? (
              <>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {t("changeRequests.healthCurrent")}
                  </p>
                  <p className="break-words whitespace-pre-line">
                    {healthDetail.data?.currentHealthNote}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {t("changeRequests.healthRequested")}
                  </p>
                  <p className="break-words whitespace-pre-line">
                    {healthDetail.data?.requestedHealthNote === ""
                      ? t("changeRequests.healthRemoved")
                      : healthDetail.data?.requestedHealthNote}
                  </p>
                </div>
              </>
            ) : (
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
                {request.requestedTermIds
                  .filter((id) => !request.currentTermIds.includes(id))
                  .map((id) => {
                    const free = freePlaces(request, id)
                    return (
                      <div key={id}>
                        <p className="text-sm text-muted-foreground">
                          {t("changeRequests.capacity", { term: termLabels(request, [id]) })}
                        </p>
                        <p className="flex items-center gap-1">
                          {free === undefined ? (
                            t("changeRequests.checkAtApproval")
                          ) : (
                            <>
                              {`${t("changeRequests.freeBeds", { count: Math.max(0, free) })} · ${t("changeRequests.checkAtApproval")}`}
                              {/* Held also without the triangle, so the line wraps the same in both states.
                                  A term over its capacity counts its free beds below zero. */}
                              <span className="flex w-8 shrink-0">
                                <OverCapacityTooltip excess={-free} />
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    )
                  })}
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
            )}
            {request.kind === "HEALTH" && reasonField}
            {mutation.error ? (
              <Alert variant="destructive">
                <AlertDescription>{mutation.error.message}</AlertDescription>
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
                    isPending={
                      mutation.isPending &&
                      mutation.variables?.request.id === request.id &&
                      mutation.variables.decision === "approve"
                    }
                    className="sm:order-2"
                    disabled={mutation.isPending || hasCapacityChanged || isHealthUnread}
                    onClick={() => mutation.mutate({ request, decision: "approve" })}
                  >
                    {t("changeRequests.approve")}
                  </PendingButton>
                  <PendingButton
                    isPending={
                      mutation.isPending &&
                      mutation.variables?.request.id === request.id &&
                      mutation.variables.decision === "reject"
                    }
                    variant="outline"
                    disabled={mutation.isPending || isHealthUnread}
                    onClick={() =>
                      request.kind === "HEALTH"
                        ? mutation.mutate({ request, decision: "reject", reason })
                        : setDeclining(true)
                    }
                  >
                    {t("changeRequests.reject")}
                  </PendingButton>
                </div>
              )}
              {(isStale || hasCapacityChanged) && (
                <Button
                  type="button"
                  disabled={query.isFetching || occupancy.isFetching}
                  onClick={async () => {
                    const [requests, places] = await Promise.all([
                      query.refetch(),
                      occupancy.refetch(),
                    ])
                    if (requests.isSuccess && places.isSuccess) mutation.reset()
                  }}
                >
                  {t("changeRequests.refresh")}
                </Button>
              )}
              <Button
                variant="outline"
                size="lg"
                disabled={mutation.isPending}
                onClick={() => setSelectedId(null)}
              >
                {t("changeRequests.back")}
              </Button>
            </div>
            {request.kind !== "HEALTH" && (
              <Dialog
                open={isDeclining}
                onOpenChange={(isOpen) => {
                  if (!mutation.isPending) setDeclining(isOpen)
                }}
              >
                <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:max-w-160 sm:p-6">
                  <DialogHeader className="text-left">
                    <DialogTitle>{t("changeRequests.reject")}</DialogTitle>
                    <DialogDescription>
                      {request.participantName} · {summary(request)}
                    </DialogDescription>
                  </DialogHeader>
                  {reasonField}
                  <p className="text-sm text-muted-foreground">{t("changeRequests.reasonHint")}</p>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      size="lg"
                      disabled={mutation.isPending}
                      onClick={() => setDeclining(false)}
                    >
                      {t("changeRequests.backToRequest")}
                    </Button>
                    <PendingButton
                      isPending={
                        mutation.isPending &&
                        mutation.variables?.request.id === request.id &&
                        mutation.variables.decision === "reject"
                      }
                      variant="destructive"
                      disabled={mutation.isPending}
                      onClick={() => mutation.mutate({ request, decision: "reject", reason })}
                    >
                      {t("changeRequests.reject")}
                    </PendingButton>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </DialogContent>
        ) : null}
      </Dialog>
    </section>
  )
}
