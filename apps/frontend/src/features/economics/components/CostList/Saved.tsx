import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { ListedCostItem } from "@/features/economics/api/costs"

/** „Ušetřeno: X“ under the amount that counts into the result, when a closed item came under its plan. */
export function Saved({ item, id }: { item: ListedCostItem; id?: string }) {
  const { t } = useTranslation("economics")
  if (!item.closed || item.saved <= 0) return null
  return (
    <span
      id={id}
      className="block text-xs/4.5 font-medium text-muted-foreground"
    >
      {t("closed.saved", { amount: formatCzk(item.saved) })}
    </span>
  )
}
