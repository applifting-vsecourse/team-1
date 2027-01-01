import { Receipt, TrendingUp, Wallet } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { amountClass, Metric } from "@/features/economics/components/Metric"
import { SignedAmount } from "@/features/economics/components/SignedAmount"
import type { evaluateScenario } from "@/features/economics/lib/scenario"

// Figma (Design system v2): Co kdyby · souhrn · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-143017; ztráta 27782-143254, nezaplatí se 27782-143491
// Nad kapacitou: „#1208 / Co kdyby · souhrn · nad kapacitou“ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-120823 (360 px: 28377-120856)
export function ScenarioSummary({ outcome }: { outcome: ReturnType<typeof evaluateScenario> }) {
  const { t } = useTranslation("economics")
  const { result, breakEven, exceededCapacity, margin, isCovered, expected, difference } = outcome

  return (
    <Card className="p-0">
      <dl className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
        <Metric
          icon={Wallet}
          label={t("scenarios.result")}
        >
          <SignedAmount
            value={result}
            arrowClassName="text-foreground"
          />
        </Metric>
        <Metric
          icon={Receipt}
          label={t("breakEven.title")}
        >
          {breakEven === null || margin === null ? (
            <>
              <span className={cn(amountClass, "text-status-critical")}>
                {t("scenarios.never")}
              </span>
              <span className="text-sm text-status-critical">{t("scenarios.neverDetail")}</span>
            </>
          ) : (
            <>
              <span className={amountClass}>
                {t("scenarios.breakEvenParticipants", { total: breakEven })}
              </span>
              {exceededCapacity !== null ? (
                <span className="text-sm text-status-critical">
                  {t("scenarios.overCapacity", { capacity: exceededCapacity })}
                </span>
              ) : margin < 0 || isCovered ? (
                <span
                  className={cn(
                    "text-sm",
                    margin < 0 ? "text-status-critical" : "text-status-success",
                  )}
                >
                  {margin < 0
                    ? t("breakEven.shortfall", { total: -margin })
                    : t("breakEven.aboveBreakEven", { total: margin })}
                </span>
              ) : null}
            </>
          )}
        </Metric>
        <Metric
          icon={TrendingUp}
          label={t("scenarios.difference")}
        >
          <SignedAmount value={difference} />
          <span className="text-sm text-muted-foreground">
            {t("scenarios.expectation", {
              participants: expected.count,
              price: formatCzk(expected.price),
            })}
          </span>
        </Metric>
      </dl>
    </Card>
  )
}
