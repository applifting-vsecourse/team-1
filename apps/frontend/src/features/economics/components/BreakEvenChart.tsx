import type { CSSProperties } from "react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { currentLanguage, INTL_LOCALES } from "@/i18n"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { CostOverview } from "@/features/economics/api/costs"
import { costsAt } from "@/features/economics/lib/break-even"
import { breakEvenChart, type Scenario } from "@/features/economics/lib/scenario"

const percent = (share: number) => `${String(share * 100)}%`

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
  const { breakEven, xMax, yMax, costs, yTicks } = breakEvenChart(overview, scenario, countMax)
  // The axis is in crowns without the currency, as drawn.
  const axis = new Intl.NumberFormat(INTL_LOCALES[currentLanguage()])
  const labels = yTicks.map((value) => axis.format(value))
  const x = (value: number) => percent(value / xMax)
  const y = (value: number) => percent(1 - value / yMax)
  // Lines are drawn in a 1000 × 1000 box that stretches; text stays outside it, at its own size.
  const points = (line: readonly (readonly [number, number])[]) =>
    line
      .map(([at, value]) => `${String((at / xMax) * 1000)},${String(1000 - (value / yMax) * 1000)}`)
      .join(" ")
  const middle = Math.round(xMax / 2)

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
      {/* A picture only: the values are in the sentence below and in the summary above. */}
      <div
        aria-hidden
        className="relative h-52.5 text-xs/4.5 font-medium text-muted-foreground tabular-nums md:h-62.5"
        // Room for the longest amount of the axis.
        style={
          {
            "--axis": `${String(Math.max(...labels.map((l) => l.length)) * 7 + 9)}px`,
          } as CSSProperties
        }
      >
        <div className="absolute top-7.5 right-3.5 bottom-7.5 left-[max(var(--axis),3.625rem)] md:left-[max(var(--axis),4.5rem)]">
          {yTicks.map((value, index) => (
            <div
              key={value}
              className="absolute inset-x-0 border-t border-border"
              style={{ top: y(value) }}
            >
              <span className="absolute right-full mr-2 -translate-y-1/2 whitespace-nowrap">
                {labels[index]}
              </span>
            </div>
          ))}
          <div
            className="absolute -top-2 bottom-0 border-l border-dashed border-muted-foreground"
            style={{ left: x(count) }}
          />
          <svg
            className="absolute inset-0 size-full overflow-visible"
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
          >
            <polyline
              data-line="revenue"
              className="fill-none stroke-primary"
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
              points={points([
                [0, 0],
                [xMax, xMax * price],
              ])}
            />
            <polyline
              data-line="costs"
              className="fill-none stroke-foreground"
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
              points={points(costs)}
            />
          </svg>
          {breakEven === null ? null : (
            <div
              data-marker="break-even"
              className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground"
              style={{ left: x(breakEven), top: y(breakEven * price) }}
            >
              <span
                className={cn(
                  "absolute top-2 text-sm text-foreground",
                  // At the right end the number goes before the point, so it stays on the card.
                  breakEven / xMax > 0.85 ? "right-full mr-1" : "left-full ml-1",
                )}
              >
                {breakEven}
              </span>
            </div>
          )}
          <span
            data-marker="count"
            className="absolute -top-7.5 -translate-x-1/2 rounded-full bg-brand-warm px-1.5 py-px text-brand-warm-foreground"
            style={{ left: x(count) }}
          >
            {count}
          </span>
          <div className="absolute inset-x-0 top-full mt-2">
            <span className="absolute left-0">0</span>
            {middle > 0 && middle < xMax ? (
              <span
                className="absolute -translate-x-1/2"
                style={{ left: x(middle) }}
              >
                {middle}
              </span>
            ) : null}
            <span className="absolute right-0">{xMax}</span>
          </div>
        </div>
      </div>
      <p className="text-sm">
        {t("scenarios.chart.summary", {
          participants: count,
          revenue: formatCzk(count * price),
          costs: formatCzk(costsAt(overview, count)),
        })}
      </p>
    </Card>
  )
}
