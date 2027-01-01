import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Button } from "@/components/ui/button"

import type { PaymentOverview } from "@/features/event-overview/api/paymentOverview"
import {
  matchesStatus,
  type PaymentFilters,
} from "@/features/event-overview/components/PaymentsOverview/lib/payment-filters"

/**
 * The debts of the event in one card, three cells split by grey hairlines. A cell with a shortcut
 * sets the same filters as the table below.
 */
// Figma: F7 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27930-126837
export function PaymentTiles({
  overview,
  onShow,
}: {
  overview: PaymentOverview
  onShow: (filters: Partial<PaymentFilters>) => void
}) {
  const { t } = useTranslation("eventOverview")
  const tiles = [
    {
      title: t("paymentsOverview.totalDebt"),
      amount: overview.totalDebtCzk,
      detail: t("paymentsOverview.debtors", { count: overview.debtorCount }),
    },
    {
      title: t("paymentsOverview.statuses.OVERDUE"),
      amount: overview.debtByFilter.OVERDUE.ALL,
      detail: t("paymentsOverview.overdueCount", {
        count: overview.entries.filter((entry) => matchesStatus(entry, "OVERDUE", "ALL")).length,
      }),
      onSelect: () => onShow({ status: "OVERDUE" }),
    },
    {
      title: t("paymentsOverview.remindedDebt"),
      amount: overview.debtByFilter.ALL.SENT,
      detail: t("paymentsOverview.remindedCount", {
        count: overview.entries.filter((entry) => matchesStatus(entry, "ALL", "SENT")).length,
      }),
      onSelect: () => onShow({ reminder: "SENT" }),
    },
  ]
  return (
    <div
      aria-label={t("paymentsOverview.overview")}
      role="group"
      className="grid divide-y divide-border rounded-lg border border-border-strong bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0 nested:border-border"
    >
      {tiles.map((tile) => (
        <div
          key={tile.title}
          className="flex flex-col items-start gap-1 p-5"
        >
          <span className="text-sm text-muted-foreground">{tile.title}</span>
          <MoneyAmount
            amountCzk={tile.amount}
            className="text-2xl font-bold"
          />
          <span className="text-sm text-muted-foreground">{tile.detail}</span>
          {tile.onSelect ? (
            <Button
              type="button"
              variant="link"
              className="h-auto min-h-control p-0"
              aria-label={`${t("paymentsOverview.showInTable")}: ${tile.title}`}
              onClick={tile.onSelect}
            >
              {t("paymentsOverview.showInTable")}
              <ArrowRight aria-hidden />
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  )
}
