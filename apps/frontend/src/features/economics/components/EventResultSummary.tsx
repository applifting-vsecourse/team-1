import type { ReactNode } from "react"
import { ArrowDown, Receipt, TrendingUp, Wallet, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { CostOverview } from "@/features/economics/api/costs"

function Metric({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 items-start gap-5 px-4 pt-5 pb-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
        <Icon
          aria-hidden
          className="size-5"
        />
      </span>
      <div className="flex min-w-0 flex-col gap-1 pt-3">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="flex min-w-0 flex-col gap-1">{children}</dd>
      </div>
    </div>
  )
}

const amountClass = "text-2xl/8 font-bold tabular-nums [overflow-wrap:anywhere]"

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
            <span
              className={cn(
                amountClass,
                "flex items-center gap-1",
                balance < 0 && "text-status-critical",
                balance > 0 && "text-status-success",
              )}
            >
              {balance < 0 ? (
                <ArrowDown
                  aria-hidden
                  className="size-5 shrink-0"
                />
              ) : null}
              <span>
                {balance > 0 && "+"}
                {formatCzk(balance).replace(/^-/, "−")}
              </span>
            </span>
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
