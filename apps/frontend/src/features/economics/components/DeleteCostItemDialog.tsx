import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode, apiErrorParams } from "@/lib/api-client"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import {
  costKeys,
  deleteCostItem,
  type ListedCostItem,
  type Reserve,
} from "@/features/economics/api/costs"

import { CostDeletionDialog } from "./CostDeletionDialog"

// An item with recorded expenses is deleted together with them (D-285): the dialog says how many and for how much.
// Figma (Design system v2): #815 Dialog · Smazat položku? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49148 (360 px: node-id=27774-49238) — the toast after it is not drawn (approved addition)
export function DeleteCostItemDialog({
  eventId,
  item,
  reserve,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  item: ListedCostItem
  reserve: Reserve | null
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation(["economics", "errors"])
  const client = useQueryClient()
  // Draws are listed separately, but deleting their item deletes them too.
  const draws = reserve?.expenses.filter((draw) => draw.costItemId === item.id) ?? []
  // What the organizer is shown and confirms; replaced by the current numbers when the expenses
  // changed since the list was loaded (D-285), so they confirm again.
  const [confirmed, setConfirmed] = useState({
    count: item.expenses.length + draws.length,
    total: [...item.expenses, ...draws].reduce((sum, expense) => sum + expense.amount, 0),
  })
  const mutation = useMutation({
    mutationFn: () => deleteCostItem(eventId, item.id, confirmed),
    onError: (error) => {
      const params = apiErrorParams(error)
      if (apiErrorCode(error) === "COST_ITEM_EXPENSES_CHANGED" && params) {
        setConfirmed({ count: Number(params.count), total: Number(params.total) })
      }
    },
    onSuccess: () => {
      notify.success(t("delete.deleted"))
    },
    // The dialog stays pending until the list and its totals are current.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const isBlocked =
    (reserve?.closed === true && draws.length > 0) ||
    apiErrorCode(mutation.error) === "COST_RESERVE_CLOSED"
  const hasExpenses = confirmed.count > 0

  return (
    <CostDeletionDialog
      title={t("delete.title")}
      description={
        isBlocked
          ? t("errors:COST_RESERVE_CLOSED")
          : hasExpenses
            ? t("delete.descriptionWithExpenses", {
                expenseCount: confirmed.count,
                total: formatCzk(confirmed.total),
              })
            : t("delete.description", { name: item.name })
      }
      confirmLabel={hasExpenses ? t("delete.confirmWithExpenses") : t("delete.confirm")}
      isBlocked={isBlocked}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}
