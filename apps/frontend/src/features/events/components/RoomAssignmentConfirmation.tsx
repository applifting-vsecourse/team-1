import { type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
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
  cancelLabel,
  isRoomLock = false,
  isCrossTermMove = false,
  isDestructive = false,
  isPending = false,
  onCloseAutoFocus,
  error,
}: {
  title: string
  description: ReactNode
  action: string
  onConfirm: () => void
  onClose: () => void
  cancelLabel?: string
  isRoomLock?: boolean
  isCrossTermMove?: boolean
  isDestructive?: boolean
  isPending?: boolean
  onCloseAutoFocus?: (event: Event) => void
  error?: ReactNode
}) {
  const { t } = useTranslation("events")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className={
          isRoomLock
            ? "max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-160"
            : undefined
        }
        closeButtonDisabled={isPending}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle className={isCrossTermMove ? "min-h-control content-center" : undefined}>
            {title}
          </DialogTitle>
          {!isRoomLock ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {isRoomLock ? <DialogDescription>{description}</DialogDescription> : null}
        {error}
        <DialogFooter className={isCrossTermMove ? "[&>button[data-size=lg]]:min-h-12" : undefined}>
          <Button
            variant="outline"
            size="lg"
            onClick={onClose}
            disabled={isPending}
          >
            {cancelLabel ?? t("roomAssignmentLock.back")}
          </Button>
          <PendingButton
            size="lg"
            variant={isDestructive ? "destructive" : "default"}
            isPending={isPending}
            disabled={isPending}
            onClick={onConfirm}
          >
            {action}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
