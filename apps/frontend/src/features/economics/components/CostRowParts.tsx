import { type MouseEvent } from "react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { ListedCostItem } from "@/features/economics/api/costs"

// Mint while pointed at or while its menu is open, not just for being opened.
export const openingRow =
  "cursor-pointer hover:bg-accent has-aria-expanded:bg-card has-aria-expanded:hover:bg-accent has-[[aria-haspopup=menu][aria-expanded=true]]:bg-accent"
export const amountCell = "px-2 text-right tabular-nums"
// The wash stays while the menu is open.
export const rowButton =
  "size-9 text-muted-foreground hover:bg-wash active:bg-wash data-[state=open]:bg-wash"

/** A click anywhere on the row outside its buttons opens or closes it. */
export const onRowClick = (toggle: () => void) => (event: MouseEvent<HTMLTableRowElement>) => {
  // Portaled menu events bubble through React even though they are outside the row.
  if (
    event.target instanceof Element &&
    event.currentTarget.contains(event.target) &&
    !event.target.closest("button")
  ) {
    const selection = event.currentTarget.ownerDocument.getSelection()
    if (
      selection &&
      !selection.isCollapsed &&
      selection.getRangeAt(0).intersectsNode(event.currentTarget)
    ) {
      return
    }
    toggle()
  }
}

// Figma (Design system v2): #822 Náklady · překročení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-41048 (mobil: node-id=27774-41666)
export function CostConsumption({
  item: { plan, paid },
  isDecorative = false,
}: {
  item: Pick<ListedCostItem, "plan" | "paid">
  /** The phone reads the amounts as the description of its toggle. */
  isDecorative?: boolean
}) {
  const { t } = useTranslation("economics")
  const isOverPlan = paid > plan
  const fill = isOverPlan ? 100 : plan > 0 ? (paid / plan) * 100 : 0

  return (
    <Progress
      value={fill}
      role="meter"
      aria-hidden={isDecorative || undefined}
      aria-label={t("consumption.label")}
      aria-valuetext={t("consumption.value", { paid: formatCzk(paid), plan: formatCzk(plan) })}
      className={cn(
        "h-1 rounded-sm bg-accent! group-hover:bg-wash!",
        isOverPlan
          ? "[&_[data-slot=progress-indicator]]:bg-field-error"
          : "dark:[&_[data-slot=progress-indicator]]:bg-link",
      )}
    />
  )
}

/** The pill next to the name of a closed item. */
export function ClosedBadge({ id }: { id?: string }) {
  const { t } = useTranslation("economics")
  return (
    <Badge
      id={id}
      className="bg-wash"
    >
      {t("closed.badge")}
    </Badge>
  )
}

/** „Ušetřeno: X“ under the amount that counts into the result, when a closed item came under its plan. */
export function Saved({ item, id }: { item: { closed: boolean; saved: number }; id?: string }) {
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
