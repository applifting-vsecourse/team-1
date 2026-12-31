import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { BreakEvenPlot } from "@/features/economics/components/BreakEvenChart/BreakEvenPlot"
import { costsAt } from "@/features/economics/lib/break-even"
import { breakEvenChart, type Scenario } from "@/features/economics/lib/scenario"

// Figma (Design system v2): Graf bodu zvratu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-143965; mobil 27782-145933
export function BreakEvenChart({
  overview,
  scenario,
  countMax,
}: {
  overview: CostOverview
  scenario: Scenario
  countMax: number
}) {
  const { t } = useTranslation("economics")
  const { count, price } = scenario
  const chart = breakEvenChart(overview, scenario, countMax)

  return (
    <Card className="gap-4 p-5">
      <h3 className="text-base font-semibold">{t("scenarios.chart.title")}</h3>
      <ul className="flex gap-4 text-xs/4.5 font-medium text-muted-foreground">
        <li className="flex items-center gap-2">
          <span
            aria-hidden
            className="h-1 w-3 rounded-full bg-primary"
          />
          {t("scenarios.chart.revenue")}
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden
            className="h-1 w-3 rounded-full bg-foreground"
          />
          {t("scenarios.chart.costs")}
        </li>
      </ul>
      <BreakEvenPlot
        chart={chart}
        scenario={scenario}
      />
      <p className="text-sm">
        {t("scenarios.chart.summary", {
          participants: count,
          revenue: formatCzk(count * price + overview.result.otherIncome),
          costs: formatCzk(costsAt(overview, count)),
        })}
      </p>
    </Card>
  )
}
