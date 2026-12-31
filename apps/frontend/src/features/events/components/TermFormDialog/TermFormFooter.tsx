import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"

import type { EventTerm } from "@/features/events/api/terms"

import type { TermStep } from "./lib/term-step"

export function TermFormFooter({
  term,
  step,
  isPending,
  isSaveDisabled,
  onCancelTerm,
  onClose,
  backToPeriod,
}: {
  term: EventTerm | null
  step: TermStep
  isPending: boolean
  isSaveDisabled: boolean
  onCancelTerm: (term: EventTerm) => void
  onClose: () => void
  backToPeriod: () => void
}) {
  const { t } = useTranslation("events")
  const isSecondStep = step === "due" || step === "launch"
  return (
    <DialogFooter>
      {term && step === "single" ? (
        // X17: the destructive action sits apart on the left as a red quiet button.
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="text-destructive hover:text-destructive sm:mr-auto"
          disabled={isPending}
          onClick={() => onCancelTerm(term)}
        >
          {t("terms.cancel")}
        </Button>
      ) : null}
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={isPending}
        onClick={(event) => {
          // A second click on Back must not discard the edit after returning to step one.
          if (step === "period" && event.detail > 1) return
          if (isSecondStep) backToPeriod()
          else onClose()
        }}
      >
        {t(isSecondStep ? "terms.form.returnToTerm" : "terms.form.close")}
      </Button>
      <PendingButton
        type="submit"
        className={step !== "single" ? "flex-1" : undefined}
        size="lg"
        disabled={isSaveDisabled}
        isPending={isPending}
      >
        {isPending
          ? t("terms.form.saving")
          : step === "period"
            ? t("terms.form.nextDue")
            : term
              ? t("terms.form.save")
              : t("terms.form.submitAdd")}
      </PendingButton>
    </DialogFooter>
  )
}
