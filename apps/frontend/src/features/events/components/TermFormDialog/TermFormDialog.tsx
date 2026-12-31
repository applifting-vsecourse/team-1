import { isNetworkError } from "ky"
import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DialogStep } from "@/components/molecules/DialogStep"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"
import { FixedDateTermFields } from "@/features/events/components/FixedDateTermFields"
import { TermDateAndPriceFields } from "@/features/events/components/TermDateAndPriceFields"

import { useTermForm } from "./hooks/useTermForm"
import { TermDueStep } from "./TermDueStep"
import { TermFormFooter } from "./TermFormFooter"
import { TermLaunchStep } from "./TermLaunchStep"

type TermFormDialogProps = {
  eventId: string
  isPaymentDateFixed?: boolean
  /** The term being edited; without it the dialog adds a new one. */
  term: EventTerm | null
  onClose: () => void
  onSaved: (kind: "added" | "edited", term: EventTerm) => void
  /** Opens the cancel confirmation of the edited term. */
  onCancelTerm: (term: EventTerm) => void
}

/**
 * X16 / X16a / X17: add or edit a term — name, period and price per person.
 * The dialog is mounted only while open, so its form always starts fresh.
 */
// Figma: Přidat termín · datum splatnosti v režimu pevného data · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28035-11357 (mobile 28035-12158)
// Figma: Krok 1 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-56077 (mobile 28422-56393)
export function TermFormDialog({
  eventId,
  isPaymentDateFixed = false,
  term,
  onClose,
  onSaved,
  onCancelTerm,
}: TermFormDialogProps) {
  const { t } = useTranslation(["events", "common"])
  const state = useTermForm({ eventId, term, isPaymentDateFixed, onSaved })
  const { form, step, startsOn, endsOn, due, shouldWarnAboutStays, isPending, error, submit } =
    state
  const fields = { form, startsOn, endsOn, isPending }
  const isNarrow = isPaymentDateFixed || step === "launch"
  const description = isNarrow ? null : t("terms.form.description")
  const isSecondStep = step === "due" || step === "launch"
  const stepTitle =
    step === "due"
      ? t("terms.form.dueStep")
      : step === "launch"
        ? t("terms.form.launchStep")
        : t("terms.form.periodStep")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className={cn("gap-4 p-4 sm:p-6", isNarrow ? "sm:max-w-lg" : "max-sm:px-3 sm:max-w-200")}
        aria-describedby={description ? "term-form-description" : undefined}
        closeButtonDisabled={isPending}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-lg tracking-tight">
            {term ? t("terms.form.editTitle") : t("terms.form.addTitle")}
          </DialogTitle>
          {description ? (
            <DialogDescription id="term-form-description">{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={submit}
            className="flex flex-col gap-4"
          >
            {step !== "single" ? (
              <DialogStep
                step={isSecondStep ? 2 : 1}
                total={2}
                title={stepTitle}
              />
            ) : null}
            {step === "launch" ? (
              <TermLaunchStep
                key={startsOn}
                startsOn={startsOn}
                launch={state.launch}
                isPending={isPending}
              />
            ) : step === "due" && term ? (
              <TermDueStep
                key={startsOn}
                startsOn={startsOn}
                endsOn={endsOn}
                previous={term.paymentDueOn}
                selected={due}
                onChange={(date) => form.setValue("paymentDueOn", date)}
                isPending={isPending}
              />
            ) : isPaymentDateFixed ? (
              <FixedDateTermFields
                {...fields}
                isEditing={Boolean(term)}
              />
            ) : (
              <TermDateAndPriceFields {...fields} />
            )}
            {shouldWarnAboutStays ? (
              <Alert variant="warning">
                <CircleAlert />
                <AlertDescription>{t("terms.form.clearStayWarning")}</AlertDescription>
              </Alert>
            ) : null}
            {error ? (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>
                  {isNetworkError(error) ? t("common:state.offline") : error.message}
                </AlertDescription>
              </Alert>
            ) : null}

            <TermFormFooter
              term={term}
              step={step}
              onCancelTerm={onCancelTerm}
              onClose={onClose}
              backToPeriod={state.backToPeriod}
              isPending={isPending}
              isSaveDisabled={state.isSaveDisabled}
            />
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
