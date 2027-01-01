import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"

export function ExpenseDialogFooter({
  isEdit,
  isPending,
  isCheckingDraw,
  isSubmitDisabled,
  onDelete,
}: {
  isEdit: boolean
  isPending: boolean
  /** Finding out whether an unconfirmed draw was saved; only sending waits for it. */
  isCheckingDraw: boolean
  isSubmitDisabled: boolean
  onDelete?: () => void
}) {
  const { t } = useTranslation("economics")
  return (
    <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none [&>button]:min-h-12">
      {/* First in the DOM: left on desktop, last on a phone. */}
      {onDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="xl"
          // The frame's „danger“ red, the one of the „Smazat“ button.
          className="px-5 text-field-error sm:mr-auto"
          disabled={isPending}
          onClick={onDelete}
        >
          {t("expense.delete")}
        </Button>
      ) : null}
      <DialogClose asChild>
        <Button
          type="button"
          variant="outline"
          size="xl"
          className="px-5"
          disabled={isPending}
        >
          {t("dialog.cancel")}
        </Button>
      </DialogClose>
      <PendingButton
        type="submit"
        size="xl"
        className="px-5"
        disabled={isSubmitDisabled}
        isPending={isPending || isCheckingDraw}
      >
        {t(isEdit ? "edit.submit" : "expense.record")}
      </PendingButton>
    </DialogFooter>
  )
}
