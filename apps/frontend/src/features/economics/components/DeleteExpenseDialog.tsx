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
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { costKeys, deleteExpense, type Expense } from "@/features/economics/api/costs"

// Figma (Design system v2): #819 Dialog · Smazat výdaj? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-50360 (360 px: node-id=27774-50455)
export function DeleteExpenseDialog({
  eventId,
  itemId,
  expense,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  itemId: string | null
  expense: Expense
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteExpense(eventId, itemId, expense.id),
    onSuccess: () => {
      notify.success(t("expense.deleted"))
    },
    // The dialog stays pending until the list and its totals are current.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const confirm = async () => {
    try {
      await mutation.mutateAsync()
    } catch {
      return
    }
    onClose()
  }
  const amount = formatCzk(expense.amount)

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
        <DialogTitle className="text-xl/7">{t("expense.deleteTitle")}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {expense.description
            ? t("expense.deleteDescription", { name: expense.description, amount })
            : t("expense.deleteDescriptionUnnamed", { amount })}
        </DialogDescription>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertTitle>{mutation.error.message}</AlertTitle>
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
