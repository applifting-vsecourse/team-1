import { useTranslation } from "react-i18next"

import { WarningTooltip } from "@/components/molecules/WarningTooltip"
import { formatCzk } from "@/lib/money"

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

  return (
    <WarningTooltip
      id={id}
      text={t("consumption.overPlan", { amount: formatCzk(amount) })}
      className={className}
    />
  )
}
