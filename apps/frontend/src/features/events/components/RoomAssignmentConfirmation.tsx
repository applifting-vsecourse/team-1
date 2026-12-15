import { type ReactNode } from "react"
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

export function RoomAssignmentConfirmation({
  title,
  description,
  action,
  onConfirm,
  onClose,
}: {
  title: string
  description: ReactNode
  action: string
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            onClick={onClose}
          >
            {t("roomAssignmentLock.back")}
          </Button>
          <Button
            size="lg"
            onClick={onConfirm}
          >
            {action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
