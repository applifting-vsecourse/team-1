import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
import { currentLanguage } from "@/i18n"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { groupAmount } from "@/features/economics/lib/amount"
import { costsAt } from "@/features/economics/lib/break-even"

// Figma (Design system v2): #1208 / Nápověda otevřená · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-120781
// (360 px: 28377-120802); bez přihlášek 28379-36908 (28379-36925), další příjmy 28379-36942 (28379-36959), bod zvratu 0 28379-36976 (28379-36993)
export function BreakEvenHelp({
  overview,
  price,
  count,
}: {
  overview: CostOverview
  price: number
  count: number | null
}) {
  const { t } = useTranslation("economics")
  const { otherIncome } = overview.result
  const isFromTerms = overview.estimate.priceSource === "TERMS"

  // How the count came out: revenue against the costs at that same count, over capacity too.
  const calculation = count
    ? [
        t("breakEven.revenue", {
          participants: groupAmount(String(count), currentLanguage()),
          price: formatCzk(price),
          revenue: formatCzk(count * price),
        }),
        ...(otherIncome > 0
          ? [
              t("breakEven.otherIncome", { amount: formatCzk(otherIncome) }),
              t("breakEven.totalRevenue", { revenue: formatCzk(count * price + otherIncome) }),
            ]
          : []),
        t("breakEven.costs", { costs: formatCzk(costsAt(overview, count)) }),
      ].join("\n")
    : null
  // The basis names the price only where nothing else does: with nothing to cover.
  const basis =
    count === 0
      ? t(isFromTerms ? "breakEven.basisTermsPrice" : "breakEven.basisParticipationsPrice", {
          price: formatCzk(price),
        })
      : t(isFromTerms ? "breakEven.basisTerms" : "breakEven.basisParticipations")

  return (
    <TouchHelpTooltip
      icon={<Info aria-hidden />}
      label={t("breakEven.help")}
      text={calculation ? `${calculation}\n\n${basis}` : basis}
      className="-mr-2 text-muted-foreground"
      contentClassName="w-72 text-wrap whitespace-pre-line tabular-nums"
    />
  )
}
