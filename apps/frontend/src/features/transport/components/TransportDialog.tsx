import { useTranslation } from "react-i18next"

import { DialogStep } from "@/components/molecules/DialogStep"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"
import { useRepeatedPressGuard } from "@/hooks/useRepeatedPressGuard"
import { formatDateTime } from "@/lib/date"
import { termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type {
  TermTransport,
  TransportKind,
  TransportSummary,
} from "@/features/transport/api/transport"
import { TransportDepartureFields } from "@/features/transport/components/TransportDialog/TransportDepartureFields"
import { TransportDialogActions } from "@/features/transport/components/TransportDialog/TransportDialogActions"
import { TransportOptionFields } from "@/features/transport/components/TransportDialog/TransportOptionFields"
import { TransportTypeFields } from "@/features/transport/components/TransportDialog/TransportTypeFields"
import { useTransportDialog } from "@/features/transport/components/TransportDialog/useTransportDialog"

// Add or edit a way of transport of a term: a ride (name, place and time of departure) or own
// transport (only instructions). Both can carry optional instructions for the participant.
// Figma v2: Přidat způsob dopravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28355-4859
// 360 px: 28355-5095; Odjezd: 28355-5221, 28355-5450; Kapacita a pokyny: 28355-5576, 28355-5804.
// The design notes (28354-4837) describe navigation and saving for edits.
export function TransportDialog({
  eventId,
  term,
  kind: initialKind,
  transport,
  canAddOwn,
  copyable,
  onClose,
}: {
  eventId: string
  term: TermTransport
  /** The kind of an existing transport; a new one starts as a ride and can be switched. */
  kind: TransportKind
  /** Present when editing. */
  transport?: TransportSummary
  /** Own transport is offered once per term. */
  canAddOwn: boolean
  /** Rides of other terms to start a new one from. */
  copyable: TransportSummary[]
  onClose: () => void
}) {
  const { t } = useTranslation(["transport", "common"])
  const state = useTransportDialog({
    eventId,
    term,
    initialKind,
    transport,
    canAddOwn,
    copyable,
    onClose,
  })
  const pressGuard = useRepeatedPressGuard()
  const { form, isRide, isRideEdit, isAdding, isTypeStep, isDepartureStep, isPending } = state
  const stepTitle = isTypeStep
    ? t("createSteps.type")
    : isDepartureStep
      ? t("createSteps.departure")
      : t("createSteps.capacity")
  const title = transport ? t(isRide ? "editTitle" : "editOwnTitle") : t("add")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        closeButtonDisabled={isPending}
        onPointerDownOutside={pressGuard.onPointerDownOutside}
        className={cn(
          "max-h-[90dvh] overflow-y-auto bg-card",
          isRideEdit || isAdding ? "sm:max-w-120" : "sm:max-w-132",
          isAdding && "max-sm:p-5 max-sm:[&_[data-slot=dialog-close]]:right-5",
        )}
      >
        {isAdding || isRideEdit ? null : (
          <p className="pr-dialog-close text-xs font-medium wrap-anywhere text-muted-foreground uppercase">
            {termTitle({ ...term, name: term.termName })}
          </p>
        )}
        <DialogHeader>
          <DialogTitle className={cn(isAdding && "text-xl")}>{title}</DialogTitle>
        </DialogHeader>
        {isAdding || isRideEdit ? (
          <DialogStep
            step={state.step}
            total={state.total}
            title={stepTitle}
            navigation={
              isRideEdit
                ? {
                    titles: [t("createSteps.departure"), t("createSteps.capacity")],
                    disabled: isPending,
                    onStepChange: state.setStep,
                  }
                : undefined
            }
          />
        ) : null}
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={state.submit}
          >
            <fieldset
              disabled={isPending}
              className="flex min-w-0 flex-col gap-4"
            >
              {isTypeStep ? (
                <TransportTypeFields
                  kind={state.kind}
                  setKind={state.setKind}
                  sourceId={state.sourceId}
                  selectSource={state.selectSource}
                  copyable={copyable}
                  canAddOwn={canAddOwn}
                />
              ) : null}
              {isDepartureStep ? (
                <TransportDepartureFields
                  term={term}
                  isRideEdit={isRideEdit}
                />
              ) : null}
              {state.hasOptions ? (
                <TransportOptionFields
                  isRide={isRide}
                  isAdding={isAdding}
                />
              ) : null}
            </fieldset>
            {state.finalDeparture ? (
              <div className="flex flex-col gap-1 rounded-lg bg-wash p-4 text-sm">
                <p className="font-semibold">{t("createSteps.summary")}</p>
                <p>
                  {t("typeRide")} · {form.getValues("name").trim()}
                </p>
                <p className="text-muted-foreground">
                  {form.getValues("departurePlace").trim()} · {formatDateTime(state.finalDeparture)}
                </p>
              </div>
            ) : null}
            {isDepartureStep ? (
              <p className="text-xs text-muted-foreground">{t("requiredNote")}</p>
            ) : null}
            {state.error ? (
              <ErrorState
                title={t("saveFailed")}
                error={state.error}
              />
            ) : null}
            <TransportDialogActions
              isAdding={isAdding}
              isRideEdit={isRideEdit}
              canGoBack={isAdding && state.step > 1}
              isPending={isPending}
              canSubmit={state.canSubmit}
              goBack={(event) => {
                pressGuard.remember(event)
                state.goBack()
              }}
            />
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
