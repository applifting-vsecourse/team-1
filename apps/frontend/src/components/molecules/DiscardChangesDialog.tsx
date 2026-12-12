import { useRef } from "react"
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
  const opener = useRef<HTMLElement | null>(null)
  const shouldRestoreFocus = useRef(true)

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onKeepEditing()
      }}
    >
      <DialogContent
        onOpenAutoFocus={() => {
          opener.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null
        }}
        onCloseAutoFocus={(event) => {
          if (shouldRestoreFocus.current && opener.current?.isConnected) {
            event.preventDefault()
            opener.current.focus()
          }
        }}
      >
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
            onClick={() => {
              shouldRestoreFocus.current = false
              onDiscard()
            }}
          >
            {t("discardChanges.discard")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
