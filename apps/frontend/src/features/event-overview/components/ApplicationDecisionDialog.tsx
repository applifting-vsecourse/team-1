import { useId, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CircleX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { apiErrorCode } from "@/lib/api-client"
import { formatDateRange } from "@/lib/date"
import { todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { applicationKeys, organizerKeys, participantKeys } from "@/lib/queryKeys"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  decideApplication,
  termStatusesQueryOptions,
  type TermStatus,
  type TermStatusDetail,
} from "@/features/event-overview/api/termStatus"

const COPY = {
  CONFIRMED: { title: "confirmTitle", submit: "confirm" },
  WAITLISTED: { title: "waitlistTitle", submit: "waitlist" },
  CANCELLED: { title: "rejectTitle", submit: "rejectSubmit" },
} as const

type DecisionTerm = TermStatusDetail & { status: "TO_EVALUATE" | "WAITLISTED" }

type DialogProps = {
  application: ListedApplication
  eventId: string
  hasPayments: boolean
  status: TermStatus
  onClose: () => void
}

function canDecide(term: TermStatusDetail, status: TermStatus): term is DecisionTerm {
  return (
    term.status === "TO_EVALUATE" ||
    (status === "CONFIRMED" &&
      term.status === "WAITLISTED" &&
      !term.confirmationExceedsCapacity &&
      term.startsOn > todayIsoInAppZone())
  )
}

// Figma: Potvrzení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28079-80365 (360 px: 28079-80745), volba termínů 28079-81003 (360 px: 28079-81198)
// Figma: Nad kapacitu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28202-42302 (360 px: 28202-42755), volba termínů 28233-39504 (360 px: 28233-39890)
// Figma: Náhradníci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28247-19478 (360 px: 28247-20005), volba termínů 28247-20330 (360 px: 28247-20822)
// Figma: Zamítnutí · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28247-21149 (360 px: 28247-21635), volba termínů 28247-21956 (360 px: 28247-22448)
export function ApplicationDecisionDialog(props: DialogProps) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery({
    ...termStatusesQueryOptions(props.application.id),
    refetchOnMount: "always",
  })
  const title = t(`applicationDecision.${COPY[props.status].title}`, {
    name: `${props.application.firstName} ${props.application.lastName}`,
  })
  const eligible = query.data?.filter((term): term is DecisionTerm => canDecide(term, props.status))

  if (eligible && (query.isFetchedAfterMount || !query.isFetching) && eligible.length > 0) {
    return (
      <ApplicationDecisionForm
        {...props}
        title={title}
        initialTerms={eligible}
      />
    )
  }

  return (
    <Dialog
      open
      onOpenChange={props.onClose}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-160"
      >
        <DialogTitle>{title}</DialogTitle>
        {query.isFetching ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState
            title={t("termStatus.errorTitle")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <Alert variant="destructive">
            <AlertDescription>{t("applicationDecision.noTerms")}</AlertDescription>
          </Alert>
        )}
      </DialogContent>
    </Dialog>
  )
}

function ApplicationDecisionForm({
  title,
  initialTerms,
  application,
  eventId,
  hasPayments,
  status,
  onClose,
}: DialogProps & { title: string; initialTerms: DecisionTerm[] }) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const id = useId()
  const [terms, setTerms] = useState(initialTerms)
  const [isChoice] = useState(initialTerms.length > 1)
  const [selected, setSelected] = useState(
    () =>
      new Set(
        terms
          .filter((term) => terms.length === 1 || term.status === "TO_EVALUATE")
          .map((term) => term.termId),
      ),
  )
  const [approved, setApproved] = useState<ReadonlySet<string>>(new Set())
  const chosen = terms.filter((term) => selected.has(term.termId))
  const isConfirm = status === "CONFIRMED"
  const needsConsent = (term: DecisionTerm) => isConfirm && term.confirmationExceedsCapacity
  const hasCapacityConsent = chosen.every(
    (term) => !needsConsent(term) || approved.has(term.termId),
  )
  const mutation = useMutation({
    mutationFn: () =>
      decideApplication(
        application.id,
        status,
        chosen.map((term) => ({
          termId: term.termId,
          expectedFrom: term.status,
          ...(needsConsent(term) && { confirmOverCapacity: approved.has(term.termId) }),
        })),
      ),
    onSuccess: async () => {
      onClose()
      await Promise.all([
        client.invalidateQueries({ queryKey: overviewKeys.all() }),
        client.invalidateQueries({ queryKey: overviewKeys.occupancy(eventId) }),
        client.invalidateQueries({ queryKey: organizerKeys.application(application.id) }),
        client.invalidateQueries({ queryKey: participantKeys.applications() }),
        client.invalidateQueries({ queryKey: applicationKeys.detail(application.id) }),
      ])
    },
    onError: async (error) => {
      const code = apiErrorCode(error)
      if (code !== "CAPACITY_EXCEEDED" && code !== "INVALID_STATUS_TRANSITION") return
      // Fetch directly so a background refetch can't unmount the dialog or reset its selection.
      try {
        const latest = await client.fetchQuery({
          ...termStatusesQueryOptions(application.id),
          staleTime: 0,
        })
        const next = latest.filter(
          (term): term is DecisionTerm =>
            canDecide(term, status) &&
            terms.some((old) => old.termId === term.termId && old.status === term.status),
        )
        if (chosen.some((term) => !next.some((entry) => entry.termId === term.termId))) {
          setSelected(new Set())
        }
        setTerms(next)
      } catch {
        // Keep the original write error visible if the refreshed capacity could not be loaded.
      }
      setApproved(new Set())
    },
  })
  const toggleTerm = (termId: string, isChecked: boolean) => {
    const next = new Set(selected)
    if (isChecked) next.add(termId)
    else next.delete(termId)
    setSelected(next)
    if (!isChecked) {
      const remaining = new Set(approved)
      remaining.delete(termId)
      setApproved(remaining)
    }
  }

  const description =
    status === "CONFIRMED"
      ? "confirmDescription"
      : status === "WAITLISTED"
        ? "waitlistDescription"
        : isChoice
          ? "rejectSeveralDescription"
          : "rejectOneDescription"

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        closeButtonDisabled={mutation.isPending}
        className="max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-160"
        onPointerDownOutside={(event) => {
          if (mutation.isPending) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (mutation.isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {terms.map((term) => {
          const field = `${id}-${term.termId}`
          const isChecked = selected.has(term.termId)
          const statusText = t(
            term.status === "TO_EVALUATE"
              ? "applications.toEvaluate"
              : "applicationDecision.freeWaitlist",
          )
          const dates = formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })
          const caption = [
            term.name,
            isConfirm || isChoice || !term.name ? dates : null,
            isChoice || !isConfirm ? statusText : null,
          ]
            .filter(Boolean)
            .join(" · ")
          const occupancy = {
            occupied: term.confirmationOccupied,
            capacity: term.confirmationCapacity,
            next: term.confirmationNextOccupied,
          }
          return (
            <div
              key={term.termId}
              className="space-y-3"
            >
              {isChoice ? (
                <div className="flex items-center gap-3">
                  <Checkbox
                    id={field}
                    checked={isChecked}
                    disabled={mutation.isPending}
                    onCheckedChange={(value) => toggleTerm(term.termId, value === true)}
                  />
                  <Label
                    htmlFor={field}
                    className="font-normal"
                  >
                    {caption}
                  </Label>
                </div>
              ) : (
                <p className={isConfirm ? "text-sm" : "text-sm text-muted-foreground"}>{caption}</p>
              )}
              {isConfirm && isChecked && (
                <div className={isChoice ? "space-y-3 pl-8" : "space-y-3"}>
                  <p className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
                    {!needsConsent(term) && (
                      <span>{t("applicationDecision.occupancy", occupancy)}</span>
                    )}
                    {hasPayments && (
                      <span>
                        {t("applicationDecision.amountDue", {
                          amount: formatCzk(term.confirmationDueCzk),
                        })}
                      </span>
                    )}
                  </p>
                  {needsConsent(term) && (
                    <>
                      <Alert
                        variant="destructive"
                        className="border-transparent bg-destructive/10"
                      >
                        <CircleX aria-hidden="true" />
                        <AlertTitle>{t("termStatus.overCapacityTitle")}</AlertTitle>
                        <AlertDescription>
                          {t("termStatus.overCapacityDescription", occupancy)}
                        </AlertDescription>
                      </Alert>
                      <div className="flex items-center gap-3">
                        <Checkbox
                          id={`${field}-approval`}
                          checked={approved.has(term.termId)}
                          disabled={mutation.isPending}
                          onCheckedChange={(value) => {
                            const next = new Set(approved)
                            if (value === true) next.add(term.termId)
                            else next.delete(term.termId)
                            setApproved(next)
                          }}
                        />
                        <Label
                          htmlFor={`${field}-approval`}
                          className="font-normal"
                        >
                          {t("applicationDecision.approveCapacity")}
                        </Label>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
        <DialogDescription>{t(`applicationDecision.${description}`)}</DialogDescription>
        {mutation.error && (
          <Alert variant="destructive">
            <AlertDescription>{mutation.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            {t("termStatus.dialog.back")}
          </Button>
          <PendingButton
            size="lg"
            isPending={mutation.isPending}
            disabled={chosen.length === 0 || !hasCapacityConsent}
            onClick={() => mutation.mutate()}
          >
            {t(`applicationDecision.${COPY[status].submit}`)}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
