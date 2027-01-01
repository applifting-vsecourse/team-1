import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export function CostItemDialogFooter({
  isEdit,
  isPending,
  onDelete,
}: {
  isEdit: boolean
  isPending: boolean
  onDelete?: () => void
}) {
  const { t } = useTranslation("economics")
  return (
    <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none">
      {/* First in the DOM: left on desktop, last on a phone. */}
      {onDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="lg"
          // The frame's „danger“ red, the one of the „Smazat“ button.
          className="text-base font-semibold text-field-error sm:mr-auto"
          disabled={isPending}
          onClick={onDelete}
        >
          {t("edit.delete")}
        </Button>
      ) : null}
      <DialogClose asChild>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="text-base font-semibold"
          disabled={isPending}
        >
          {t("dialog.cancel")}
        </Button>
      </DialogClose>
      <PendingButton
        type="submit"
        size="lg"
        // The loading mark stands before „Přidávám…“; „Uložit“ keeps its label.
        className={cn(
          "text-base font-semibold",
          isPending && !isEdit && "flex-row-reverse text-sm font-medium sm:min-w-55",
        )}
        isPending={isPending}
      >
        {isEdit ? t("edit.submit") : t(isPending ? "dialog.submitting" : "add")}
      </PendingButton>
    </DialogFooter>
  )
}
