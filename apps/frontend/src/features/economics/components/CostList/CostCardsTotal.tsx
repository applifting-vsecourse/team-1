import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"

export function CostCardsTotal({ label, total }: { label: string; total: CostOverview["total"] }) {
  const { t } = useTranslation("economics")
  return (
    <div className="flex flex-col gap-1 border-t border-border-strong bg-wash px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-base font-semibold">{label}</span>
        <span className="font-medium tabular-nums">{formatCzk(total.forecast)}</span>
      </div>
      <p className="text-muted-foreground">
        {t("planAndPaid", { plan: formatCzk(total.plan), paid: formatCzk(total.paid) })}
      </p>
    </div>
  )
}
