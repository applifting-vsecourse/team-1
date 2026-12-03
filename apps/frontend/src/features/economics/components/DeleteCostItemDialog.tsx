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

import { costKeys, deleteCostItem, type ListedCostItem } from "@/features/economics/api/costs"

// An item with recorded expenses is deleted together with them (D-285): the dialog says how many and for how much.
// Figma (Design system v2): #815 Dialog · Smazat položku? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49148 (360 px: node-id=27774-49238) — the toast after it is not drawn (approved addition)
export function DeleteCostItemDialog({
  eventId,
  item,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  item: ListedCostItem
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteCostItem(eventId, item.id),
    onSuccess: () => {
      notify.success(t("delete.deleted"))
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
  const hasExpenses = item.expenses.length > 0
  const expensesTotal = item.expenses.reduce((sum, expense) => sum + expense.amount, 0)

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
        <DialogTitle className="text-xl/7">{t("delete.title")}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {hasExpenses
            ? t("delete.descriptionWithExpenses", {
                expenseCount: item.expenses.length,
                total: formatCzk(expensesTotal),
              })
            : t("delete.description", { name: item.name })}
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
            {hasExpenses ? t("delete.confirmWithExpenses") : t("delete.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
