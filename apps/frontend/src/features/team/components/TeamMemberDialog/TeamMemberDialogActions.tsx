import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"

/** The second click of a double click is ignored: it must not skip a step, save or close. */
export function TeamMemberDialogActions({
  submitLabel,
  isPending,
  isDisabled,
  onCancel,
  onBack,
}: {
  submitLabel: string
  isPending: boolean
  isDisabled: boolean
  onCancel: () => void
  /** Present when the dialog can go back a step; it takes the place of cancel. */
  onBack?: () => void
}) {
  const { t } = useTranslation(["team", "common"])
  return (
    <DialogFooter className="sm:*:flex-none">
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={isPending}
        onClick={(event) => {
          if (event.detail > 1) return
          if (onBack) onBack()
          else onCancel()
        }}
      >
        {onBack ? t("common:dialogStep.back") : t("form.cancel")}
      </Button>
      <PendingButton
        type="submit"
        size="lg"
        isPending={isPending}
        disabled={isDisabled}
        onClick={(event) => {
          if (event.detail > 1) event.preventDefault()
        }}
      >
        {isPending ? t("form.saving") : submitLabel}
      </PendingButton>
    </DialogFooter>
  )
}
