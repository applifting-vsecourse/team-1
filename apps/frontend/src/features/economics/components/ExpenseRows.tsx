import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import type { Expense, ListedCostItem } from "@/features/economics/api/costs"
import { expenseName } from "@/features/economics/lib/expense"

import { ExpenseReceiptDialog } from "./ExpenseReceiptDialog/ExpenseReceiptDialog"

export type ExpenseActions = {
  eventId: string
  onEditExpense: (item: ListedCostItem | null, expense: Expense) => void
  onDeleteExpense: (item: ListedCostItem | null, expense: Expense) => void
}

type Props = {
  item: ListedCostItem | null
  expenses: Expense[]
  actions: ExpenseActions
}

export const iconButton = "size-9 text-muted-foreground hover:bg-card active:bg-card"
/** The line at the left of the expenses of an item: they belong to it. */
export const line = "border-l-2 border-border"

/** The expenses of an opened item as rows of the table, under a line that belongs to the item. */
// Figma (Design system v2): #818 Náklady · rozbalená položka s výdaji · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-33748; po zapsání 27774-34760; po smazání 27774-35834
export function ExpenseTableRows({ item, expenses, actions }: Props) {
  const { t } = useTranslation("economics")

  if (!expenses.length) {
    return (
      <TableRow className="hover:bg-card">
        <TableCell
          colSpan={7}
          className="py-3 pl-10 text-muted-foreground"
        >
          {t("expense.noneYet")}
        </TableCell>
      </TableRow>
    )
  }

  return (
    <>
      {expenses.map((expense) => (
        <TableRow
          key={expense.id}
          className="border-b-0 hover:bg-accent"
        >
          <TableCell
            colSpan={3}
            className="p-0 whitespace-normal"
          >
            <div className={`${line} ml-6 flex items-center gap-4 py-1.5 pr-2 pl-10`}>
              <DateTile date={expense.date} />
              <span className="sr-only">{formatDate(expense.date)}</span>
              <span className="min-w-0 wrap-anywhere">{expense.description}</span>
            </div>
          </TableCell>
          <TableCell className="px-2 text-right tabular-nums">
            {formatCzk(expense.amount)}
          </TableCell>
          <TableCell colSpan={2} />
          <TableCell className="pr-4 pl-2">
            <ExpenseButtons
              item={item}
              expense={expense}
              actions={actions}
            />
          </TableCell>
        </TableRow>
      ))}
      {/* The 8 px under the last expense, before the line of the group. */}
      <TableRow className="h-2 hover:bg-card">
        <TableCell
          colSpan={7}
          className="p-0"
        />
      </TableRow>
    </>
  )
}

/** The same inside an opened card on a phone. */
// Figma (Design system v2): #818 Náklady · rozbalená položka s výdaji (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-34402; po zapsání 27774-35446; po smazání 27774-36496
export function ExpenseCardRows({ item, expenses, actions }: Props) {
  const { t } = useTranslation("economics")

  if (!expenses.length) {
    return (
      <p className="border-t border-border pt-2 pr-4 pb-3 pl-8 text-muted-foreground">
        {t("expense.none")}
      </p>
    )
  }

  return (
    <div className="border-t border-border pb-2 pl-4">
      <ul className={line}>
        {expenses.map((expense) => (
          <li
            key={expense.id}
            className="flex min-h-13 items-center gap-2 py-1.5 pr-2 pl-4 transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:bg-accent"
          >
            <DateTile date={expense.date} />
            <span className="sr-only">{formatDate(expense.date)}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              {expense.description ? (
                <span className="wrap-anywhere">{expense.description}</span>
              ) : null}
              <span className="font-medium tabular-nums">{formatCzk(expense.amount)}</span>
            </span>
            <ExpenseButtons
              item={item}
              expense={expense}
              actions={actions}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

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
