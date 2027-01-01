import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function DiscardChangesDialog({
  onKeep,
  onDiscard,
}: {
  onKeep: () => void
  onDiscard: () => void
}) {
  const { t } = useTranslation(["participant", "common"])
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onKeep()
      }}
    >
      <DialogContent className="sm:max-w-160">
        <DialogHeader>
          <DialogTitle>{t("edit.discardTitle")}</DialogTitle>
          <DialogDescription>{t("common:discardChanges.description")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onKeep}
          >
            {t("edit.keepEditing")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onDiscard}
          >
            {t("edit.discard")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
