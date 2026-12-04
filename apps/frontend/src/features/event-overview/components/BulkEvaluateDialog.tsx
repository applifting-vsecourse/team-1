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

// Figma (Design system v2): #872 Náhled · nevejdou se všichni · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-14689 (mobile 28030-14988)
// Figma (Design system v2): #872 Náhled · chybí volba · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-15149 (mobile 28030-15455)
// Figma (Design system v2): #872 Náhled · vejdou se všichni · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-15613 (mobile 28030-15898)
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
  const [isRestInvalid, setIsRestInvalid] = useState(false)
  // No default: the organizer chooses what happens to those who do not fit.
  const [rest, setRest] = useState<BulkDecision | undefined>(undefined)
  const data = preview.isError ? undefined : preview.data
  const hasCandidates = (data?.selected.total ?? 0) > 0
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
      setIsRestInvalid(false)
      await preview.refetch()
    },
  })
  const isStaleError = apiErrorCode(evaluate.error) === EVALUATION_PLAN_CHANGED
  const isUncertain = hasUncertainOutcome(evaluate.error)
  return (
    <BulkActionDialog
      title={t(isUncertain ? "bulkDecision.uncertainTitle" : "bulkEvaluation.action")}
      isFullScreenOnMobile={false}
      className="gap-5 sm:max-w-130 [&_[data-slot=dialog-header]]:items-center"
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
            disabled={!hasCandidates || evaluate.isPending || preview.isFetching}
            onClick={() => {
              if (!data) return
              if (data.rest.total > 0 && !rest) {
                setIsRestInvalid(true)
                return
              }
              evaluate.mutate(data)
            }}
          >
            {t("bulkEvaluation.action")}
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
              <p className="rounded-lg bg-status-success-bg px-4 py-3 text-sm font-medium">
                {data.rest.total === 0
                  ? t("bulkEvaluation.previewAllFit", { selected: data.selected.total })
                  : t("bulkEvaluation.previewSummary", {
                      confirmed: data.confirm.total,
                      selected: data.selected.total,
                    })}
              </p>
              {data.confirm.total > 0 && (
                <BulkDetail
                  className="gap-1"
                  label={t("bulk.willConfirm")}
                  value={<BulkNames names={data.confirm.applications.map(({ name }) => name)} />}
                />
              )}
              {data.rest.total > 0 && (
                <>
                  <BulkDetail
                    className="gap-1"
                    label={
                      data.confirm.total === 0
                        ? t("bulkEvaluation.doesNotFit")
                        : t("bulkEvaluation.doesNotFitCount", { count: data.rest.total })
                    }
                    value={<BulkNames names={data.rest.applications.map(({ name }) => name)} />}
                  />
                  <RestChoice
                    rest={rest}
                    onChange={(option) => {
                      setRest(option)
                      setIsRestInvalid(false)
                    }}
                    isDisabled={evaluate.isPending}
                    isInvalid={isRestInvalid}
                  />
                </>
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

/** What happens to those who do not fit; no default, the organizer chooses. */
function RestChoice({
  rest,
  onChange,
  isDisabled,
  isInvalid,
}: {
  rest: BulkDecision | undefined
  onChange: (rest: BulkDecision) => void
  isDisabled: boolean
  isInvalid: boolean
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col gap-1">
      <p
        id="bulk-evaluation-rest-question"
        className="text-sm font-medium"
      >
        {t("bulkEvaluation.restQuestion")}
      </p>
      <RadioGroup
        value={rest ?? ""}
        onValueChange={(value) => onChange(value as BulkDecision)}
        aria-labelledby="bulk-evaluation-rest-question"
        aria-invalid={isInvalid || undefined}
        aria-describedby={isInvalid ? "bulk-evaluation-rest-error" : undefined}
        required
        disabled={isDisabled}
        className="gap-0"
      >
        {(["WAITLIST", "REJECT"] as const).map((option) => (
          <Label
            key={option}
            className="min-h-control gap-3 text-base font-normal"
            htmlFor={`bulk-evaluation-rest-${option}`}
          >
            <RadioGroupItem
              id={`bulk-evaluation-rest-${option}`}
              value={option}
            />
            {t(option === "WAITLIST" ? "bulkDecision.waitlist" : "bulkDecision.reject")}
          </Label>
        ))}
      </RadioGroup>
      {isInvalid && (
        <p
          id="bulk-evaluation-rest-error"
          role="alert"
          className="text-sm text-field-error"
        >
          {t("bulkEvaluation.restRequired")}
        </p>
      )}
    </div>
  )
}
