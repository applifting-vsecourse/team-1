import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"

type Categories = CostOverview["categorySummaries"]
type ReserveSummary = NonNullable<CostOverview["reserveSummary"]>

// Figma (Design system v2): Náklady podle kategorií · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-145862
export function CostCategoriesChart({
  categories,
  reserve,
}: {
  categories: Categories
  /** The reserve without the draws counted in an item's category (D-388). */
  reserve?: ReserveSummary | null
}) {
  const { t } = useTranslation("economics")
  if (categories.length === 0 && !reserve) return null
  // The reserve is the last row, outside the categories.
  const rows = [
    ...categories,
    ...(reserve ? [{ id: "reserve", name: t("reserve.title"), ...reserve }] : []),
  ]
  // The longest bar belongs to the most expensive category.
  const largest = Math.max(...rows.map(({ forecast }) => forecast))

  return (
    <Card className="gap-3 p-5">
      <h2 className="text-base/6 font-semibold">{t("byCategory.title")}</h2>
      {/* The rows say both parts in words, so the legend and the bars are only visual. */}
      <div
        aria-hidden
        className="flex gap-4 text-xs/4.5 font-medium text-muted-foreground"
      >
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-sm bg-primary" />
          {t("byCategory.paid")}
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-sm bg-accent" />
          {t("byCategory.left")}
        </span>
      </div>
      <ul className="flex flex-col gap-3">
        {rows.map(({ id, name, forecast, paid }) => (
          <li
            key={id}
            className="flex min-w-0 flex-col gap-1"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0 text-sm [overflow-wrap:anywhere]">{name}</span>
              <span className="text-base/6 font-semibold tabular-nums">{formatCzk(forecast)}</span>
            </div>
            <div
              aria-hidden
              className="h-2 min-w-1 overflow-hidden rounded-full bg-accent"
              style={{ width: `${(forecast / largest) * 100}%` }}
            >
              <div
                className="h-full bg-primary"
                style={{ width: `${(paid / forecast) * 100}%` }}
              />
            </div>
            <p className="text-xs/4.5 font-medium text-muted-foreground">
              {t("byCategory.split", {
                paid: formatCzk(paid),
                remaining: formatCzk(forecast - paid),
              })}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
