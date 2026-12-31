import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { apiErrorCode } from "@/lib/api-client"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import {
  bulkEvaluationPreviewQueryOptions,
  evaluateSelected,
  EVALUATION_PLAN_CHANGED,
  type BulkEvaluationPreview,
  type BulkEvaluationRestChoice,
  type BulkEvaluationResult,
} from "@/features/event-overview/api/bulkEvaluation"
import { BulkActionDialog } from "@/features/event-overview/components/BulkActionDialog/BulkActionDialog"
import { BulkEvaluationPreviewContent } from "@/features/event-overview/components/BulkEvaluateDialog/BulkEvaluationPreviewContent"
import {
  hasUncertainOutcome,
  RefreshAfterWrite,
} from "@/features/event-overview/components/RefreshAfterWrite"

// Figma: Vyhodnotit · volba nevybraná · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22025 · mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22099
// Figma: Vyhodnotit · chybí volba · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22176 · mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22250
// Figma: Vyhodnotit · Nedělat nic · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-27201 · mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-27402
// Figma: Vyhodnotit · nevejde se nikdo · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22327 · mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22401
// Figma (Design system v2): Náhled · vejdou se všichni · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-15613 (mobile 28030-15898)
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
  const [rest, setRest] = useState<BulkEvaluationRestChoice | undefined>(undefined)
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
      className="gap-5 max-sm:top-4 max-sm:translate-y-0 sm:max-w-130 [&_[data-slot=dialog-header]]:items-center"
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
              if (rest === "KEEP" && data.confirm.total === 0) {
                onClose()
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
            <BulkEvaluationPreviewContent
              data={data}
              rest={rest}
              onChangeRest={(option) => {
                setRest(option)
                setIsRestInvalid(false)
              }}
              isPending={evaluate.isPending}
              isRestInvalid={isRestInvalid}
            />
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
