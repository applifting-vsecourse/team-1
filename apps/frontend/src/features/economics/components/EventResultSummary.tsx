import { Receipt, TrendingUp, Wallet } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { amountClass, Metric, SignedAmount } from "@/features/economics/components/Metric"

// Figma (Design system v2): Výsledek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-141278
export function EventResultSummary({ result }: { result: CostOverview["result"] }) {
  const { t } = useTranslation("economics")
  const { collected, costs, paid, remaining, balance, overpayments } = result

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-0">
        <dl className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
          <Metric
            icon={Wallet}
            label={t("result.collected")}
          >
            <span className={amountClass}>{formatCzk(collected)}</span>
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
            <SignedAmount value={balance} />
          </Metric>
        </dl>
      </Card>
      {overpayments > 0 ? (
        <p className="text-xs/4.5 font-medium text-muted-foreground">
          {t("result.overpayments", { amount: formatCzk(overpayments) })}
        </p>
      ) : null}
    </div>
  )
}
