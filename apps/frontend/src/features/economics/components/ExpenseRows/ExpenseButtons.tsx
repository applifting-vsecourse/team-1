import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { Expense, ListedCostItem } from "@/features/economics/api/costs"
import { ExpenseReceiptDialog } from "@/features/economics/components/ExpenseReceiptDialog/ExpenseReceiptDialog"
import { expenseName } from "@/features/economics/lib/expense"

import type { ExpenseActions } from "./types"

const iconButton = "size-9 text-muted-foreground hover:bg-card active:bg-card"

// Figma (Design system v2): #824 Výdaj s fotkou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-152277 (360 px: 27782-155356)
export function ExpenseButtons({
  item,
  expense,
  actions,
  isLocked = false,
}: {
  item: ListedCostItem | null
  expense: Expense
  actions: ExpenseActions
  /** The reserve a draw is from is closed (D-212): it can only be looked at. */
  isLocked?: boolean
}) {
  const { t } = useTranslation("economics")
  const name = expenseName(expense)

  const canChangeExpense = !isLocked && !item?.closed
  if (!canChangeExpense && expense.receipts.length === 0) return null

  return (
    <div className="flex shrink-0 justify-end">
      {expense.receipts.length > 0 ? (
        <ExpenseReceiptDialog
          className={iconButton}
          eventId={actions.eventId}
          expenseId={expense.id}
          name={name}
          receipts={expense.receipts}
        />
      ) : null}
      {canChangeExpense ? (
        <>
          <Button
            data-cost-expense={expense.id}
            variant="ghost"
            size="icon"
            className={iconButton}
            aria-label={t("expense.editNamed", { name })}
            title={t("expense.editNamed", { name })}
            onClick={() => {
              actions.onEditExpense(item, expense)
            }}
          >
            <Pencil aria-hidden />
          </Button>
          <Button
            data-cost-expense-delete={expense.id}
            variant="ghost"
            size="icon"
            className={iconButton}
            aria-label={t("expense.deleteNamed", { name })}
            title={t("expense.deleteNamed", { name })}
            onClick={() => {
              actions.onDeleteExpense(item, expense)
            }}
          >
            <Trash2 aria-hidden />
          </Button>
        </>
      ) : null}
    </div>
  )
}
