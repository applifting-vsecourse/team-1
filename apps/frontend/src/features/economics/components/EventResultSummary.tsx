import { Receipt, TrendingUp, Wallet } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { amountClass, Metric } from "@/features/economics/components/Metric"
import { SignedAmount } from "@/features/economics/components/SignedAmount"

import { OverpaymentsTooltip } from "./OverpaymentsTooltip"

// Figma (Design system v2): Výsledek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-141278
// Figma (Design system v2): #835 / Výsledek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-144708 (360 px: 27777-145004)
export function EventResultSummary({
  onShowIncome,
  result,
  hasExpectedIncome = false,
}: {
  onShowIncome?: () => void
  result: CostOverview["result"]
  hasExpectedIncome?: boolean
}) {
  const { t } = useTranslation("economics")
  const {
    collected,
    expectedIncome,
    expectedBalance,
    otherIncome,
    costs,
    paid,
    remaining,
    balance,
    overpayments,
  } = result

  return (
    <Card className="p-0">
      <dl className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
        <Metric
          icon={Wallet}
          label={
            <span className="inline-flex items-center gap-1">
              {t(hasExpectedIncome ? "result.expectedIncome" : "result.collected")}
              {overpayments > 0 ? <OverpaymentsTooltip amount={overpayments} /> : null}
            </span>
          }
        >
          <span className={amountClass}>
            {formatCzk(hasExpectedIncome ? expectedIncome : collected)}
          </span>
          {otherIncome > 0 && onShowIncome ? (
            <Button
              variant="link"
              type="button"
              className="h-auto w-fit p-0 text-left whitespace-normal text-link underline underline-offset-2"
              onClick={onShowIncome}
            >
              {t("income.summary", { amount: formatCzk(otherIncome) })}
            </Button>
          ) : otherIncome > 0 ? (
            <span className="text-sm text-muted-foreground">
              {t("income.summary", { amount: formatCzk(otherIncome) })}
            </span>
          ) : null}
        </Metric>
        <Metric
          icon={Receipt}
          label={t("result.costs")}
        >
          <span className={amountClass}>{formatCzk(costs)}</span>
          <span className="text-sm text-muted-foreground">
            {t("result.split", { paid: formatCzk(paid), remaining: formatCzk(remaining) })}
          </span>
        </Metric>
        <Metric
          icon={TrendingUp}
          label={t("result.title")}
        >
          <SignedAmount value={hasExpectedIncome ? expectedBalance : balance} />
        </Metric>
      </dl>
    </Card>
  )
}
