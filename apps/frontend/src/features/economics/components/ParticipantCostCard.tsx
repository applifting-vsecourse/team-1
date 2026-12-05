import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { CostOverview } from "@/features/economics/api/costs"

// Figma (Design system v2): Na účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-145802
export function ParticipantCostCard({ overview }: { overview: CostOverview }) {
  const { t } = useTranslation("economics")
  const { participantCount, result, estimate } = overview
  const { averagePrice, capacity } = estimate
  // No price without a term, same as the break-even card.
  if (averagePrice === null) return null

  const cost = participantCount > 0 ? Math.round(result.costs / participantCount) : null
  const difference = cost === null ? null : averagePrice - cost
  const rows = [
    { label: t("perParticipant.price"), value: formatCzk(averagePrice) },
    { label: t("perParticipant.cost"), value: cost === null ? "–" : formatCzk(cost) },
    {
      label: t("perParticipant.difference"),
      value:
        difference === null
          ? "–"
          : `${difference > 0 ? "+" : ""}${formatCzk(difference).replace(/^-/, "−")}`,
      className: cn(
        difference !== null && difference > 0 && "text-status-success",
        difference !== null && difference < 0 && "text-status-critical",
      ),
    },
    {
      label: t("perParticipant.confirmed"),
      // No rooms set up = no capacity to show.
      value: capacity > 0 ? `${participantCount} / ${capacity}` : participantCount,
    },
  ]

  return (
    <Card className="gap-3 p-5">
      <h3 className="text-base font-semibold">{t("perParticipant.title")}</h3>
      <dl className="flex flex-col gap-3">
        {rows.map(({ label, value, className }) => (
          <div
            key={label}
            className="flex items-center gap-2"
          >
            <dt className="min-w-0 flex-1 text-sm text-muted-foreground">{label}</dt>
            <dd className={cn("text-right text-base/6 font-semibold tabular-nums", className)}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
