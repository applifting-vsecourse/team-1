import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { apiErrorCode } from "@/lib/api-client"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { BulkDecision } from "@/features/event-overview/api/bulkDecision"
import {
  bulkEvaluationPreviewQueryOptions,
  evaluateSelected,
  EVALUATION_PLAN_CHANGED,
  type BulkEvaluationPreview,
  type BulkEvaluationResult,
} from "@/features/event-overview/api/bulkEvaluation"
import {
  BulkActionDialog,
  BulkDetail,
  BulkNames,
} from "@/features/event-overview/components/BulkActionDialog"
import {
  hasUncertainOutcome,
  RefreshAfterWrite,
} from "@/features/event-overview/components/RefreshAfterWrite"

// Figma (Design system v2): US-140 Volba pro zbylé · nic nevybráno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27137-114904 (mobile 27137-115190)
// Figma (Design system v2): US-140 Volba pro zbylé · Zamítnout vybráno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27137-115342 (mobile 27137-115627)
// Figma (Design system v2): US-140 Vše se vejde · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27137-116216 (mobile 27137-116491)
// #872 adds the names from the server preview to the existing dialog.
export function BulkEvaluateDialog({
  eventId,
  termId,
  applications,
  onClose,
  onDone,
}: {
  eventId: string
  termId: string
  applications: ListedApplication[]
  onClose: () => void
  onDone: (result: BulkEvaluationResult) => void
}) {
  const { t } = useTranslation("eventOverview")
  const ids = applications.map((application) => application.id)
  const preview = useQuery(bulkEvaluationPreviewQueryOptions(eventId, termId, ids))
  const [isChanged, setIsChanged] = useState(false)
  // No default: the organizer chooses what happens to those who do not fit.
  const [rest, setRest] = useState<BulkDecision | undefined>(undefined)
  const data = preview.isError ? undefined : preview.data
  const hasCandidates = (data?.selected.total ?? 0) > 0
  const hasRest = (data?.rest.total ?? 0) > 0
  const evaluate = useMutation({
    mutationFn: (shown: BulkEvaluationPreview) =>
      evaluateSelected(
        eventId,
        termId,
        ids,
        {
          confirm: shown.confirm.applications.map(({ applicationId }) => applicationId),
          rest: shown.rest.applications.map(({ applicationId }) => applicationId),
        },
        shown.rest.total > 0 ? rest : undefined,
      ),
    onSuccess: onDone,
    onError: async (error) => {
      if (apiErrorCode(error) !== EVALUATION_PLAN_CHANGED) return
      setIsChanged(true)
      setRest(undefined)
      await preview.refetch()
    },
  })
  const isStaleError = apiErrorCode(evaluate.error) === EVALUATION_PLAN_CHANGED
  const isUncertain = hasUncertainOutcome(evaluate.error)
  return (
    <BulkActionDialog
      title={
        isUncertain
          ? t("bulkDecision.uncertainTitle")
          : hasRest && (data?.confirm.total ?? 0) > 0
            ? t("bulkEvaluation.action")
            : t("bulkEvaluation.title", { count: data?.selected.total ?? applications.length })
      }
      isFullScreenOnMobile={false}
      isBusy={evaluate.isPending}
      onClose={onClose}
      submit={
        isUncertain ? (
          <RefreshAfterWrite
            label={t("bulkDecision.refreshList")}
            onRefreshed={onClose}
          />
        ) : (
          <PendingButton
            isPending={evaluate.isPending}
            size="lg"
            className="h-12 md:min-w-40"
            disabled={
              !hasCandidates || evaluate.isPending || preview.isFetching || (hasRest && !rest)
            }
            onClick={() => data && evaluate.mutate(data)}
          >
            {t("bulkEvaluation.submit")}
          </PendingButton>
        )
      }
    >
      {!data && preview.isPending ? (
        <LoadingState label={t("queue.loading")} />
      ) : !data ? (
        <ErrorState
          title={t("bulkEvaluation.action")}
          error={preview.error ?? new Error()}
          onRetry={() => void preview.refetch()}
        />
      ) : (
        <>
          {isChanged && (
            <Alert>
              <TriangleAlert aria-hidden="true" />
              <AlertTitle className="line-clamp-none">{t("bulkEvaluation.changed")}</AlertTitle>
            </Alert>
          )}
          {!hasCandidates ? (
            <p>{t("bulkEvaluation.empty")}</p>
          ) : (
            <>
              {hasRest ? <RestWarning data={data} /> : <p>{t("bulkEvaluation.confirmAll")}</p>}
              {data.confirm.total > 0 && (
                <BulkDetail
                  label={t("bulk.willConfirm")}
                  value={<BulkNames names={data.confirm.applications.map(({ name }) => name)} />}
                />
              )}
              {hasRest && (
                <RestChoice
                  count={data.rest.total}
                  names={data.rest.applications.map(({ name }) => name)}
                  rest={rest}
                  onChange={setRest}
                  isDisabled={evaluate.isPending}
                />
              )}
            </>
          )}
        </>
      )}
      {isUncertain && <p role="alert">{t("bulkDecision.uncertain")}</p>}
      {evaluate.error && !isStaleError && !isUncertain && (
        <ErrorState
          title={t("bulkEvaluation.action")}
          error={evaluate.error}
        />
      )}
    </BulkActionDialog>
  )
}

/** Some selected applications do not fit: how many of them are confirmed. */
function RestWarning({ data }: { data: BulkEvaluationPreview }) {
  const { t } = useTranslation("eventOverview")
  const { confirm, selected } = data
  return (
    <Alert>
      <TriangleAlert aria-hidden="true" />
      <AlertTitle className="line-clamp-none">
        {confirm.total === 0
          ? t("bulkEvaluation.confirmNone")
          : t("bulkEvaluation.restWarning", { confirmed: confirm.total, selected: selected.total })}
      </AlertTitle>
    </Alert>
  )
}

/** What happens to those who do not fit; no default, the organizer chooses. */
function RestChoice({
  count,
  names,
  rest,
  onChange,
  isDisabled,
}: {
  count: number
  names: string[]
  rest: BulkDecision | undefined
  onChange: (rest: BulkDecision) => void
  isDisabled: boolean
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col gap-3">
      <p
        id="bulk-evaluation-rest-question"
        className="text-sm font-medium"
      >
        {t("bulkEvaluation.restQuestion", { count })}
      </p>
      <BulkNames names={names} />
      <RadioGroup
        value={rest ?? ""}
        onValueChange={(value) => onChange(value as BulkDecision)}
        aria-labelledby="bulk-evaluation-rest-question"
        disabled={isDisabled}
      >
        {(["WAITLIST", "REJECT"] as const).map((option) => (
          <div
            key={option}
            className="flex items-center gap-3"
          >
            <RadioGroupItem
              id={`bulk-evaluation-rest-${option}`}
              value={option}
            />
            <Label htmlFor={`bulk-evaluation-rest-${option}`}>
              {t(option === "WAITLIST" ? "bulkEvaluation.restWaitlist" : "bulkDecision.reject")}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  )
}
