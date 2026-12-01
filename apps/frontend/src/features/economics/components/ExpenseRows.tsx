import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { Expense, ListedCostItem } from "@/features/economics/api/costs"
import { expenseName } from "@/features/economics/lib/expense"

export type ExpenseActions = {
  onRecord: (item: ListedCostItem) => void
  onEdit: (item: ListedCostItem) => void
  onEditExpense: (item: ListedCostItem, expense: Expense) => void
  onDeleteExpense: (item: ListedCostItem, expense: Expense) => void
}

type Props = {
  item: ListedCostItem
  /** The expense recorded just now. */
  highlightedId?: string
  actions: ExpenseActions
}

const iconButton = "size-9 text-muted-foreground hover:bg-card active:bg-card"
const action = "h-9 rounded-md px-3 font-semibold"

/** The expenses of an opened item as rows of the table, followed by what can be done with it. */
// Figma (Design system v2): #818 Náklady · po zapsání výdaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-34760; #819 Náklady · po smazání výdaje 27774-35834
export function ExpenseTableRows({ item, highlightedId, actions }: Props) {
  const { t } = useTranslation("economics")

  return (
    <>
      {item.expenses.map((expense) => {
        const background = expense.id === highlightedId ? "bg-accent" : "bg-wash"
        return (
          <TableRow
            key={expense.id}
            data-highlighted={expense.id === highlightedId || undefined}
            className={cn(
              background,
              expense.id === highlightedId ? "hover:bg-accent" : "hover:bg-wash",
            )}
          >
            <TableCell
              colSpan={3}
              className="py-1.5 pr-2 pl-10 whitespace-normal"
            >
              <div className="flex items-center gap-4">
                <DateTile date={expense.date} />
                <span className="sr-only">{formatDate(expense.date)}</span>
                <span className="min-w-0 wrap-anywhere">{expense.description}</span>
              </div>
            </TableCell>
            <TableCell className="px-2 text-right tabular-nums">
              {formatCzk(expense.amount)}
            </TableCell>
            <TableCell />
            <TableCell className="pr-4 pl-2">
              <ExpenseButtons
                item={item}
                expense={expense}
                actions={actions}
              />
            </TableCell>
          </TableRow>
        )
      })}
      <TableRow className="bg-wash hover:bg-wash">
        <TableCell
          colSpan={6}
          className="py-2 pr-4 pl-10"
        >
          <div className="flex flex-wrap gap-2">
            <Button
              data-cost-record={item.id}
              variant="outline"
              className={action}
              onClick={() => {
                actions.onRecord(item)
              }}
            >
              {t("expense.record")}
            </Button>
            <Button
              variant="ghost"
              className={action}
              onClick={() => {
                actions.onEdit(item)
              }}
            >
              {t("actions.edit")}
            </Button>
          </div>
        </TableCell>
      </TableRow>
    </>
  )
}

/** The same inside an opened card on a phone. */
// Figma (Design system v2): #818 Náklady · po zapsání výdaje (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-35446; rozbalená položka 27774-34402; #819 po smazání 27774-36496
export function ExpenseCardRows({ item, highlightedId, actions }: Props) {
  const { t } = useTranslation("economics")

  return (
    <>
      {item.expenses.length ? (
        <ul>
          {item.expenses.map((expense) => (
            <li
              key={expense.id}
              data-highlighted={expense.id === highlightedId || undefined}
              className={cn(
                "flex min-h-13 items-center gap-2 border-t border-border py-1.5 pr-2 pl-4",
                expense.id === highlightedId ? "bg-accent" : "bg-wash",
              )}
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
      ) : null}
      <div className="flex flex-col items-start gap-2 border-t border-border bg-wash px-4 py-2">
        <Button
          data-cost-record={item.id}
          variant="outline"
          className={cn(action, "w-full")}
          onClick={() => {
            actions.onRecord(item)
          }}
        >
          {t("expense.record")}
        </Button>
        <Button
          variant="ghost"
          className={action}
          onClick={() => {
            actions.onEdit(item)
          }}
        >
          {t("actions.edit")}
        </Button>
      </div>
    </>
  )
}

function ExpenseButtons({
  item,
  expense,
  actions,
}: {
  item: ListedCostItem
  expense: Expense
  actions: ExpenseActions
}) {
  const { t } = useTranslation("economics")
  const name = expenseName(expense)

  return (
    <div className="flex shrink-0 justify-end">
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
    </div>
  )
}
