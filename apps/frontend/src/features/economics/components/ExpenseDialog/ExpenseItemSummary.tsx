import { useTranslation } from "react-i18next"

import { DialogDescription } from "@/components/ui/dialog"
import { formatCzk } from "@/lib/money"

import type { ListedCostItem } from "@/features/economics/api/costs"

/** The item the expense belongs to, with its plan and what is paid. */
export function ExpenseItemSummary({ item }: { item: ListedCostItem }) {
  const { t } = useTranslation("economics")
  return (
    <DialogDescription asChild>
      <div className="flex flex-col gap-1 rounded-control bg-wash px-4 py-3">
        <span className="font-semibold">{item.name}</span>
        <span className="text-sm text-muted-foreground">
          {t("expense.context", {
            plan: formatCzk(item.plan),
            paid: formatCzk(item.paid),
          })}
        </span>
      </div>
    </DialogDescription>
  )
}
