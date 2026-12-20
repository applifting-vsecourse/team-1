import type { MouseEvent } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export function TransportDialogActions({
  isAdding,
  isRideEdit,
  canGoBack,
  isPending,
  canSubmit,
  goBack,
}: {
  isAdding: boolean
  isRideEdit: boolean
  canGoBack: boolean
  isPending: boolean
  canSubmit: boolean
  goBack: (event: MouseEvent) => void
}) {
  const { t } = useTranslation(["transport", "common"])
  return (
    <DialogFooter className={isAdding || isRideEdit ? "sm:*:flex-none" : "gap-4"}>
      {canGoBack ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={(event) => {
            // The second click of a double click must not skip another step or close.
            if (event.detail <= 1) goBack(event)
          }}
        >
          {t("common:dialogStep.back")}
        </Button>
      ) : (
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className={cn(!isAdding && !isRideEdit && "sm:w-38")}
            disabled={isPending}
            onClick={(event) => {
              if (event.detail > 1) event.preventDefault()
            }}
          >
            {t(isAdding ? "cancel" : "cancelChanges")}
          </Button>
        </DialogClose>
      )}
      <PendingButton
        type="submit"
        onClick={(event) => {
          if (event.detail > 1) event.preventDefault()
        }}
        size="lg"
        className={cn(!isAdding && !isRideEdit && "sm:w-38")}
        isPending={isPending}
      >
        {isPending
          ? t("state.saving", { ns: "common" })
          : !canSubmit
            ? t("common:dialogStep.next")
            : t(isAdding ? "addSubmit" : "save")}
      </PendingButton>
    </DialogFooter>
  )
}
