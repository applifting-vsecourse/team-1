import { ChevronDown, Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { TableBody, TableCell, TableRow } from "@/components/ui/table"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { CostOverview } from "@/features/economics/api/costs"
import {
  amountCell,
  onRowClick,
  openingRow,
  rowButton,
} from "@/features/economics/components/CostRowParts/costRow"
import { ExpenseTableRows } from "@/features/economics/components/ExpenseRows/ExpenseTableRows"
import { UNASSIGNED_EXPENSES } from "@/features/economics/lib/expense"

import type { ListProps } from "./types"

/** The expenses without an item, as a last group of the table. */
export function CostTableUnassigned({
  unassigned: { paid, expenses },
  openIds,
  onOpenChange,
  actions,
}: ListProps & { unassigned: CostOverview["unassignedExpenses"] }) {
  const { t } = useTranslation("economics")
  const unassignedLabel = t("expense.unassigned")
  const unassignedAmount = formatCzk(paid)
  const isUnassignedOpen = openIds.has(UNASSIGNED_EXPENSES)
  return (
    <TableBody>
      <TableRow
        className={cn("h-15 border-b", openingRow)}
        onClick={onRowClick(() => {
          onOpenChange(UNASSIGNED_EXPENSES, !isUnassignedOpen)
        })}
      >
        <TableCell className="pr-2 pl-4 text-base font-semibold">{unassignedLabel}</TableCell>
        <TableCell className="px-2 text-muted-foreground">—</TableCell>
        <TableCell className={amountCell}>—</TableCell>
        <TableCell className={amountCell}>{unassignedAmount}</TableCell>
        <TableCell />
        <TableCell className={cn(amountCell, "font-medium")}>{unassignedAmount}</TableCell>
        <TableCell className="pr-4 pl-2">
          <div className="flex justify-end">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  data-expense-unassigned-menu
                  variant="ghost"
                  size="icon-sm"
                  className={rowButton}
                  aria-label={t("actions.menu", { name: unassignedLabel })}
                >
                  <Ellipsis aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => {
                    actions.onRecord(null)
                  }}
                >
                  {t("expense.record")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              data-expense-unassigned
              variant="ghost"
              size="icon-sm"
              className={rowButton}
              aria-expanded={isUnassignedOpen}
              aria-label={t(isUnassignedOpen ? "actions.collapse" : "actions.expand", {
                name: unassignedLabel,
              })}
              onClick={() => {
                onOpenChange(UNASSIGNED_EXPENSES, !isUnassignedOpen)
              }}
            >
              <ChevronDown
                aria-hidden
                className={cn(isUnassignedOpen && "rotate-180")}
              />
            </Button>
          </div>
        </TableCell>
      </TableRow>
      {isUnassignedOpen ? (
        <ExpenseTableRows
          item={null}
          expenses={expenses}
          actions={actions}
        />
      ) : null}
    </TableBody>
  )
}
