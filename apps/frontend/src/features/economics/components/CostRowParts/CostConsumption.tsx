import { useTranslation } from "react-i18next"

import { Progress } from "@/components/ui/progress"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { ListedCostItem } from "@/features/economics/api/costs"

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
