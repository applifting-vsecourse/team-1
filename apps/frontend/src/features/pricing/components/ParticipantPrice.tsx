import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

export function ParticipantPrice({
  amount,
  isAddon = false,
}: {
  amount: number
  isAddon?: boolean
}) {
  const { t } = useTranslation("pricing")
  return (
    <p className="flex flex-wrap items-baseline gap-x-1.5">
      <strong className="text-3xl tracking-tight whitespace-nowrap">
        {isAddon ? "+" : ""}
        {formatCzk(amount)}
      </strong>
      <span className="text-sm text-muted-foreground">{t("perParticipant")}</span>
    </p>
  )
}
