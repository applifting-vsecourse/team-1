import { useMutation, useQueryClient } from "@tanstack/react-query"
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

import { costKeys, deleteIncome, type Income } from "@/features/economics/api/costs"

// Figma (Design system v2): #835 Dialog · Smazat příjem? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-146734 (360 px: 27777-146908)
export function DeleteIncomeDialog({
  eventId,
  income,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  income: Income
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteIncome(eventId, income.id),
    // The dialog stays pending until the result is current.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const confirm = async () => {
    try {
      await mutation.mutateAsync()
    } catch {
      return
    }
    notify.success(t("income.deleted"))
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 sm:max-w-120"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">{t("income.deleteTitle")}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {t("income.deleteDescription", { name: income.name, amount: formatCzk(income.amount) })}
        </DialogDescription>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertTitle>
              {translatedErrorMessage(mutation.error) ?? t("income.deleteFailed")}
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
            {t("dialog.cancel")}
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
            {t("delete.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
