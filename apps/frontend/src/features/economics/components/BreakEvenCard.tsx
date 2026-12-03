import type { ReactNode } from "react"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { breakEvenCount } from "@/features/economics/lib/break-even"

function Warning({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-sm">
      <TriangleAlert
        aria-hidden
        className="size-5 shrink-0 text-status-critical"
      />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

// Figma (Design system v2): Bod zvratu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-147705
export function BreakEvenCard({ overview }: { overview: CostOverview }) {
  const { t } = useTranslation("economics")
  const { averagePrice, priceSource, capacity } = overview.estimate
  if (averagePrice === null) return null

  const price = formatCzk(averagePrice)
  const count = breakEvenCount(overview, averagePrice)
  const isFromTerms = priceSource === "TERMS"
  // No rooms set up = no capacity to compare with.
  const isOverCapacity = count !== null && capacity > 0 && count > capacity
  const isWarning = count === null || isOverCapacity
  const reserve = overview.participantCount - (count ?? 0)

  return (
    <Card className="gap-3 p-5">
      {count === null ? (
        <>
          <h3 className="text-base font-semibold">{t("breakEven.title")}</h3>
          <Warning>{t("breakEven.never", { price })}</Warning>
        </>
      ) : isOverCapacity ? (
        <Warning>{t("breakEven.overCapacity", { total: count, capacity })}</Warning>
      ) : (
        <>
          <h3 className="text-xl font-bold">{t("breakEven.value", { total: count })}</h3>
          {overview.participantCount === 0 ? null : reserve >= 0 ? (
            <p className="text-base font-semibold text-status-success">
              {t("breakEven.reserve", { total: reserve })}
            </p>
          ) : (
            <p className="flex items-center gap-2 text-base font-semibold text-status-critical">
              <TriangleAlert
                aria-hidden
                className="size-5 shrink-0"
              />
              {t("breakEven.shortfall", { total: -reserve })}
            </p>
          )}
        </>
      )}
      <p className="text-xs/4.5 font-medium text-muted-foreground">
        {isWarning
          ? t(isFromTerms ? "breakEven.basisTerms" : "breakEven.basisParticipations")
          : t(isFromTerms ? "breakEven.basisTermsPrice" : "breakEven.basisParticipationsPrice", {
              price,
            })}
      </p>
    </Card>
  )
}
