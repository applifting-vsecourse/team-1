import type { MouseEvent } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"

/** Cancel / Next in the first step, Back / Create event in the second one. */
export function NewEventFormFooter({
  step,
  isPending,
  onBack,
  onStepPress,
}: {
  step: 1 | 2
  isPending: boolean
  onBack: () => void
  /** A press that changes the step, and with it the height of the dialog under the pointer. */
  onStepPress: (event: MouseEvent) => void
}) {
  const { t } = useTranslation(["events", "common"])
  return (
    <DialogFooter className="sm:*:flex-none">
      {step === 1 ? (
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={(event) => {
              // The second click of a double click on "Back" must not close the dialog.
              if (event.detail > 1) event.preventDefault()
            }}
          >
            {t("new.cancel")}
          </Button>
        </DialogClose>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={(event) => {
            onStepPress(event)
            onBack()
          }}
        >
          {t("common:dialogStep.back")}
        </Button>
      )}
      <PendingButton
        type="submit"
        size="lg"
        isPending={isPending}
        onClick={(event) => {
          // The second click of a double click on "Next" must not create the event.
          if (event.detail > 1) event.preventDefault()
          else if (step === 1) onStepPress(event)
        }}
      >
        {isPending
          ? t("common:state.saving")
          : step === 1
            ? t("common:dialogStep.next")
            : t("new.form.submit")}
      </PendingButton>
    </DialogFooter>
  )
}
