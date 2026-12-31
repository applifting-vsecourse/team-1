import { ListChecks } from "lucide-react"
import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Button } from "@/components/ui/button"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"

/** The count and the debt of the filtered rows, and the switch that selects rows for a reminder. */
export function PaymentsListHeader({
  entries,
  isFiltered,
  canSelect,
  isSelecting,
  onClearFilters,
  onToggleSelecting,
}: {
  entries: PaymentOverviewEntry[]
  isFiltered: boolean
  /** Some application of the event waits for a reminder. */
  canSelect: boolean
  isSelecting: boolean
  onClearFilters: () => void
  onToggleSelecting: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const debtCzk = entries.reduce((sum, entry) => sum + entry.payableCzk, 0)
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3">
        <h2
          aria-live="polite"
          className="text-lg font-semibold"
        >
          {t("paymentsOverview.selection", { count: entries.length })}
        </h2>
        {isFiltered ? (
          <Button
            variant="link"
            className="h-auto min-h-control p-0"
            onClick={onClearFilters}
          >
            {t("paymentsOverview.clearFilters")}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {canSelect ? (
          <Button
            variant="outline"
            aria-pressed={isSelecting}
            onClick={onToggleSelecting}
          >
            <ListChecks aria-hidden />
            {t(isSelecting ? "paymentReminder.stopSelecting" : "paymentReminder.startSelecting")}
          </Button>
        ) : null}
        <p className="flex items-baseline gap-2 text-sm text-muted-foreground">
          {t("paymentsOverview.selectionDebtLabel")}
          <MoneyAmount
            amountCzk={debtCzk}
            className="text-base font-semibold text-foreground"
          />
        </p>
      </div>
    </div>
  )
}
