import type { ReactNode } from "react"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { currentLanguage } from "@/i18n"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { groupAmount } from "@/features/economics/lib/amount"
import { breakEvenCount, costsAt, isOverCapacity } from "@/features/economics/lib/break-even"

export function Warning({ children }: { children: ReactNode }) {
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
  const count = breakEvenCount(overview, averagePrice, overview.result.otherIncome)
  const isFromTerms = priceSource === "TERMS"
  const isOver = count !== null && isOverCapacity(count, capacity)
  // The basis names the price only where nothing else on the card does: with nothing to cover.
  const hasPriceInBasis = count === 0
  const reserve = overview.participantCount - (count ?? 0)
  // A reserve is only a reserve while the costs are covered at the current count.
  const isCovered =
    overview.participantCount * averagePrice + overview.result.otherIncome >=
    costsAt(overview, overview.participantCount)

  return (
    <Card className="gap-3 p-5">
      {count === null ? (
        <>
          <h3 className="text-base font-semibold">{t("breakEven.title")}</h3>
          <Warning>{t("breakEven.never", { price })}</Warning>
        </>
      ) : isOver ? (
        <Warning>{t("breakEven.overCapacity", { total: count, capacity })}</Warning>
      ) : (
        <>
          <h3 className="text-xl font-bold">{t("breakEven.value", { total: count })}</h3>
          {overview.participantCount === 0 || (reserve >= 0 && !isCovered) ? null : reserve >= 0 ? (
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
      {/* How the count came out: revenue against the costs at that same count, over capacity too. */}
      {count ? (
        <div className="text-sm tabular-nums">
          <p>
            {t("breakEven.revenue", {
              participants: groupAmount(String(count), currentLanguage()),
              price,
              revenue: formatCzk(count * averagePrice),
            })}
          </p>
          {overview.result.otherIncome > 0 ? (
            <>
              <p>
                {t("breakEven.otherIncome", { amount: formatCzk(overview.result.otherIncome) })}
              </p>
              <p>
                {t("breakEven.totalRevenue", {
                  revenue: formatCzk(count * averagePrice + overview.result.otherIncome),
                })}
              </p>
            </>
          ) : null}
          <p>{t("breakEven.costs", { costs: formatCzk(costsAt(overview, count)) })}</p>
        </div>
      ) : null}
      <p className="text-xs/4.5 font-medium text-muted-foreground">
        {hasPriceInBasis
          ? t(isFromTerms ? "breakEven.basisTermsPrice" : "breakEven.basisParticipationsPrice", {
              price,
            })
          : t(isFromTerms ? "breakEven.basisTerms" : "breakEven.basisParticipations")}
      </p>
    </Card>
  )
}
