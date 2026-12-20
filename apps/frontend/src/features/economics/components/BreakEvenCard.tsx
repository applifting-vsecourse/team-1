import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import type { CostOverview } from "@/features/economics/api/costs"
import { BreakEvenHelp } from "@/features/economics/components/BreakEvenHelp"
import { BreakEvenStatus } from "@/features/economics/components/BreakEvenStatus"
import { breakEvenCount } from "@/features/economics/lib/break-even"

// Figma (Design system v2), frames „#1208 A / Bod zvratu · …“, desktop (360 px):
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-117624 rezerva (28377-117640), chybí 28377-117657 (28377-117679),
// bez přihlášek 28377-117702 (28377-117717), nad kapacitou 28377-117733 (28377-117755), nezaplatí se 28377-117778 (28377-117796),
// další příjmy 28377-117815 (28377-117833), pokryto 28377-117852 (28377-117864)
export function BreakEvenCard({ overview }: { overview: CostOverview }) {
  const { t } = useTranslation("economics")
  const { averagePrice } = overview.estimate
  if (averagePrice === null) return null

  const count = breakEvenCount(overview, averagePrice, overview.result.otherIncome)

  return (
    <Card className="gap-3 p-5">
      <div className="flex h-5 items-center gap-2">
        <h3 className="min-w-0 flex-1 text-sm text-muted-foreground">{t("breakEven.title")}</h3>
        <BreakEvenHelp
          overview={overview}
          price={averagePrice}
          count={count}
        />
      </div>
      <BreakEvenStatus
        overview={overview}
        price={averagePrice}
        count={count}
      />
    </Card>
  )
}
