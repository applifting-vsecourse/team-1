import { useId } from "react"
import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DialogStep } from "@/components/molecules/DialogStep"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { BatchTermFields } from "@/features/events/components/BatchTermDialog/BatchTermFields"
import { TermSeriesReview } from "@/features/events/components/BatchTermDialog/TermSeriesReview"
import {
  useBatchTermDialog,
  type BatchTermDialogProps,
} from "@/features/events/components/BatchTermDialog/useBatchTermDialog"
import { LaunchDayPassedAlert } from "@/features/events/components/TermFormDialog/LaunchDayPassedAlert"
import { TermLaunchStep } from "@/features/events/components/TermFormDialog/TermLaunchStep"

export type { BatchTermAction } from "@/features/events/components/BatchTermDialog/useBatchTermDialog"

// Figma: Duplikovat termín · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-287246 (mobile 28351-287718).
// Figma v2: Série termínů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28354-5039 (360 px: 28354-5320), Kontrola (28354-5493, 28354-5778).
// Figma v2: #735 Hromadná cena · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-7904 (mobile 27828-8306).
export function BatchTermDialog(props: BatchTermDialogProps) {
  const { t } = useTranslation(["events", "common"])
  const id = useId()
  const state = useBatchTermDialog(props)
  const {
    isSeries,
    isPriceChange,
    step,
    stepNumber,
    stepTotal,
    isPending,
    name,
    priceCzk,
    seriesPeriods,
    submit,
    goBack,
    error,
    launch,
  } = state
  const isLaunchStep = step === "launch"
  const isReviewing = step === "review"
  const isLastStep = stepNumber === stepTotal
  const title = isSeries
    ? t("terms.batch.addSeries")
    : isPriceChange
      ? t("terms.batch.changePrice")
      : t("terms.batch.duplicateTitle")
  const submitLabel = isSeries
    ? t("terms.batch.seriesSubmit")
    : isPriceChange
      ? title
      : t("terms.batch.duplicate")

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) props.onClose()
      }}
    >
      <DialogContent
        aria-describedby={isPriceChange ? `${id}-description` : undefined}
        className={cn(
          "sm:max-w-130",
          isSeries && "max-sm:p-5 max-sm:[&_[data-slot=dialog-close]]:right-5",
        )}
        closeButtonDisabled={isPending}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          {stepTotal > 1 ? (
            <DialogStep
              step={stepNumber}
              total={stepTotal}
              title={t(
                isLaunchStep
                  ? "terms.form.launchStep"
                  : isReviewing
                    ? "terms.batch.seriesStepReview"
                    : isSeries
                      ? "terms.batch.seriesStepTerms"
                      : "terms.form.periodStep",
              )}
            />
          ) : null}
          {isLaunchStep ? (
            <TermLaunchStep
              launch={launch}
              isPending={isPending}
            />
          ) : isReviewing ? (
            <TermSeriesReview
              name={name}
              priceCzk={priceCzk}
              seriesPeriods={seriesPeriods}
            />
          ) : (
            <BatchTermFields
              eventId={props.eventId}
              id={id}
              action={props.action}
              state={state}
            />
          )}
          {!isLaunchStep && launch.hasDayPassed && !launch.isNeeded ? (
            <LaunchDayPassedAlert />
          ) : null}
          {error || (isReviewing && state.paymentDateError) ? (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>
                {state.paymentDateError
                  ? t(state.paymentDateError, state.paymentDateErrorParams)
                  : error?.message}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={isPending}
              onClick={(event) => {
                // The second click of a double click must not close the first step.
                if (event.detail <= 1) goBack()
              }}
            >
              {stepNumber > 1
                ? t("common:dialogStep.back")
                : t(isSeries ? "common:dialogStep.cancel" : "terms.form.close")}
            </Button>
            <PendingButton
              type="submit"
              onClick={(event) => {
                if (event.detail > 1) event.preventDefault()
              }}
              size="lg"
              isPending={isPending}
              disabled={isLaunchStep && !launch.date}
            >
              {isPending
                ? t("terms.form.saving")
                : !isLastStep
                  ? t("common:dialogStep.next")
                  : submitLabel}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
