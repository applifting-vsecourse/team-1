import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { ExpenseCardRows } from "@/features/economics/components/ExpenseRows/ExpenseCardRows"
import { UNASSIGNED_EXPENSES } from "@/features/economics/lib/expense"

import type { ListProps } from "./types"

/** The expenses without an item on a phone. */
export function UnassignedCard({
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
    <Collapsible
      open={isUnassignedOpen}
      onOpenChange={(isOpen) => {
        onOpenChange(UNASSIGNED_EXPENSES, isOpen)
      }}
    >
      <CollapsibleTrigger
        data-expense-unassigned
        className="group flex w-full flex-col gap-2 px-4 py-3 text-left hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        <span className="flex w-full items-center gap-2">
          <span className="min-w-0 flex-1 text-base font-semibold wrap-anywhere">
            {unassignedLabel}
          </span>
          <span className="font-medium tabular-nums">{unassignedAmount}</span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground group-data-[state=open]:rotate-180"
          />
        </span>
        <span className="text-muted-foreground">
          {t("expense.paid", { amount: unassignedAmount })}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ExpenseCardRows
          item={null}
          expenses={expenses}
          actions={actions}
        />
      </CollapsibleContent>
    </Collapsible>
  )
}
