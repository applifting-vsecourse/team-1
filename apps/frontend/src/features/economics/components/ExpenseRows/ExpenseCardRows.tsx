import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { ExpenseButtons } from "./ExpenseButtons"
import { expenseLine } from "./styles"
import type { ExpenseRowsProps } from "./types"

/** The same inside an opened card on a phone. */
// Figma (Design system v2): #818 Náklady · rozbalená položka s výdaji (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-34402; po zapsání 27774-35446; po smazání 27774-36496
export function ExpenseCardRows({ item, expenses, actions }: ExpenseRowsProps) {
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
      <ul className={expenseLine}>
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
