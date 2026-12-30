import { useMutation } from "@tanstack/react-query"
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
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { deleteCancellationFee } from "@/features/event-overview/api/payments"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { useRefreshAfterCancellationFee } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeSaved"

// Figma (Design system v2): Dialog · Smazat ponechanou částku? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28132-33150
export function DeleteCancellationFeeDialog({
  application,
  term,
  onClose,
}: {
  application: PaymentApplication
  term: PaymentTerm
  onClose: () => void
}) {
  const { t } = useTranslation("economics")
  const refresh = useRefreshAfterCancellationFee(application.eventId)
  const mutation = useMutation({
    mutationFn: () => deleteCancellationFee(application.id, term.termId),
    onSettled: refresh,
  })
  const confirm = async () => {
    try {
      await mutation.mutateAsync()
    } catch {
      return
    }
    notify.success(t("cancellationFee.deleted"))
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent className="gap-4 sm:max-w-120">
        <DialogTitle className="text-xl/7">{t("cancellationFee.deleteTitle")}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {t("cancellationFee.deleteDescription", {
            from: formatCzk(term.refundableCzk),
            to: formatCzk(term.refundableCzk + term.retainedCzk),
          })}
        </DialogDescription>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertTitle>
              {translatedErrorMessage(mutation.error) ?? t("cancellationFee.deleteFailed")}
            </AlertTitle>
          </Alert>
        ) : null}
        <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none [&>button]:min-h-12">
          <Button
            variant="outline"
            size="xl"
            className="px-5"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            {t("cancellationFee.back")}
          </Button>
          <PendingButton
            variant="destructive"
            size="xl"
            className="px-5"
            isPending={mutation.isPending}
            onClick={() => {
              void confirm()
            }}
          >
            {t("cancellationFee.delete")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
