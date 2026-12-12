import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

export function OverPlanTooltip({
  amount,
  className,
  id,
}: {
  amount: number
  className?: string
  id?: string
}) {
  const { t } = useTranslation("economics")
  const warning = t("consumption.overPlan", { amount: formatCzk(amount) })

  return (
    <TouchHelpTooltip
      id={id}
      icon={<TriangleAlert aria-hidden />}
      label={warning}
      text={warning}
      className={cn("text-field-error", className)}
      contentClassName="w-max"
    />
  )
}
