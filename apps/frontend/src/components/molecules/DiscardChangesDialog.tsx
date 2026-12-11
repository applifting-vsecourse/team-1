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
  onKeepEditing,
  onDiscard,
}: {
  onKeepEditing: () => void
  onDiscard: () => void
}) {
  const { t } = useTranslation("common")

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onKeepEditing()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("discardChanges.title")}</DialogTitle>
          <DialogDescription>{t("discardChanges.description")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onKeepEditing}
          >
            {t("discardChanges.keepEditing")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onDiscard}
          >
            {t("discardChanges.discard")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
