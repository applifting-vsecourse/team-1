import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { TableCell, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { ExpenseButtons } from "./ExpenseButtons"
import { expenseLine } from "./styles"
import type { ExpenseRowsProps } from "./types"

/** The expenses of an opened item as rows of the table, under a line that belongs to the item. */
// Figma (Design system v2): #818 Náklady · rozbalená položka s výdaji · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-33748; po zapsání 27774-34760; po smazání 27774-35834
export function ExpenseTableRows({ item, expenses, actions }: ExpenseRowsProps) {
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
            <div className={`${expenseLine} ml-6 flex items-center gap-4 py-1.5 pr-2 pl-10`}>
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
