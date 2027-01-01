import type { CSSProperties } from "react"

import { currentLanguage, INTL_LOCALES } from "@/i18n"
import { cn } from "@/lib/utils"

import {
  polylinePoints,
  xPosition,
  yPosition,
} from "@/features/economics/components/BreakEvenChart/lib/chart-geometry"
import type { breakEvenChart, Scenario } from "@/features/economics/lib/scenario"

export function BreakEvenPlot({
  chart,
  scenario,
}: {
  chart: ReturnType<typeof breakEvenChart>
  scenario: Scenario
}) {
  const { count, price } = scenario
  const { breakEven, intersection, xMax, yMax, costs, otherIncome, yTicks } = chart
  // The axis is in crowns without the currency, as drawn.
  const axis = new Intl.NumberFormat(INTL_LOCALES[currentLanguage()])
  const labels = yTicks.map((value) => axis.format(value))
  const x = (value: number) => xPosition(value, xMax)
  const y = (value: number) => yPosition(value, yMax)
  const points = (line: Parameters<typeof polylinePoints>[0]) => polylinePoints(line, xMax, yMax)
  const middle = Math.round(xMax / 2)

  return (
    // A picture only: the values are in the sentence below and in the summary above.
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
              [0, otherIncome],
              [xMax, xMax * price + otherIncome],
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
        {intersection === null ? null : (
          <div
            data-marker="break-even"
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground"
            style={{ left: x(intersection), top: y(intersection * price + otherIncome) }}
          >
            <span
              className={cn(
                "absolute top-2 text-sm text-foreground",
                // At the right end the number goes before the point, so it stays on the card.
                intersection / xMax > 0.85 ? "right-full mr-1" : "left-full ml-1",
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
  )
}
