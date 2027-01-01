import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { translatedErrorMessage } from "@/lib/api-client"

import type { useRetainedRefundPreview } from "@/features/event-overview/hooks/useRetainedRefundPreview"

type Props = Pick<
  ReturnType<typeof useRetainedRefundPreview>,
  "previewProblem" | "isUncertain" | "error"
> & {
  refreshError?: string
}

export function RefundAlert({ previewProblem, isUncertain, refreshError, error }: Props) {
  const { t } = useTranslation(["economics", "eventOverview", "common"])
  if (!previewProblem && !isUncertain && !error) return null
  const message = isUncertain
    ? t("eventOverview:payment.uncertainRecord")
    : error
      ? (translatedErrorMessage(error) ?? t("cancellationFee.refundFailed"))
      : (previewProblem?.message ?? t("cancellationFee.previewFailed"))
  return (
    <Alert variant="destructive">
      <AlertTitle>{message}</AlertTitle>
      {isUncertain && refreshError ? <AlertDescription>{refreshError}</AlertDescription> : null}
      {previewProblem?.retry ? (
        <Button
          type="button"
          variant="outline"
          className="col-start-2 mt-2 w-fit"
          onClick={previewProblem.retry}
        >
          {t("common:state.retry")}
        </Button>
      ) : null}
    </Alert>
  )
}
