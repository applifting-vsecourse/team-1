import { useTranslation } from "react-i18next"

import type {
  BulkEvaluationPreview,
  BulkEvaluationRestChoice,
} from "@/features/event-overview/api/bulkEvaluation"
import { BulkDetail } from "@/features/event-overview/components/BulkActionDialog/BulkDetail"
import { BulkNames } from "@/features/event-overview/components/BulkActionDialog/BulkNames"
import { BulkEvaluationRestOptions } from "@/features/event-overview/components/BulkEvaluateDialog/BulkEvaluationRestOptions"

// Figma: Vyhodnotit · Nedělat nic · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-27201 · mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-27402
export function BulkEvaluationPreviewContent({
  data,
  rest,
  onChangeRest,
  isPending,
  isRestInvalid,
}: {
  data: BulkEvaluationPreview
  rest: BulkEvaluationRestChoice | undefined
  onChangeRest: (rest: BulkEvaluationRestChoice) => void
  isPending: boolean
  isRestInvalid: boolean
}) {
  const { t } = useTranslation("eventOverview")
  return (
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
          <BulkEvaluationRestOptions
            rest={rest}
            onChange={onChangeRest}
            isDisabled={isPending}
            isInvalid={isRestInvalid}
          />
        </>
      )}
    </>
  )
}
