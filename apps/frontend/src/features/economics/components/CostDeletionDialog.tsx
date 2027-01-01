import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { translatedErrorMessage } from "@/lib/api-client"

// Figma (Design system v2): #815 Dialog · Smazat položku? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49148 (360 px: node-id=27774-49238)
export function CostDeletionDialog({
  title,
  description,
  confirmLabel,
  isBlocked,
  isPending,
  error,
  onConfirm,
  onClose,
  onCloseAutoFocus,
}: {
  title: string
  description: string
  confirmLabel: string
  isBlocked: boolean
  isPending: boolean
  error: Error | null
  onConfirm: () => void
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 sm:max-w-120"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">{title}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {description}
        </DialogDescription>
        {error && !isBlocked ? (
          <Alert variant="destructive">
            <AlertTitle>{translatedErrorMessage(error) ?? t("changeUnconfirmed")}</AlertTitle>
          </Alert>
        ) : null}
        <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none [&>button]:min-h-12">
          <Button
            variant="outline"
            size="xl"
            className="px-5"
            disabled={isPending}
            onClick={onClose}
          >
            {t(isBlocked ? "delete.close" : "dialog.cancel")}
          </Button>
          {isBlocked ? null : (
            <PendingButton
              variant="destructive"
              size="xl"
              className="px-5"
              isPending={isPending}
              onClick={onConfirm}
            >
              {confirmLabel}
            </PendingButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
