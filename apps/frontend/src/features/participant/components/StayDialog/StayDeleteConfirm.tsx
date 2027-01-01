import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function StayDeleteConfirm({
  subject,
  error,
  isPending,
  onCancel,
  onConfirm,
}: {
  subject: string
  error: Error | null
  isPending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation("participant")
  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="text-2xl">{t("stay.deleteTitle")}</DialogTitle>
        <DialogDescription className="sr-only">{subject}</DialogDescription>
      </DialogHeader>
      <p className="text-sm text-muted-foreground">{subject}</p>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      ) : null}
      <DialogFooter className="flex-row gap-2">
        <Button
          variant="ghost"
          size="lg"
          className="flex-1"
          disabled={isPending}
          onClick={onCancel}
        >
          {t("stay.cancel")}
        </Button>
        <PendingButton
          isPending={isPending}
          variant="destructive"
          size="lg"
          className="flex-1"
          onClick={onConfirm}
        >
          {t("stay.deleteConfirm")}
        </PendingButton>
      </DialogFooter>
    </>
  )
}
