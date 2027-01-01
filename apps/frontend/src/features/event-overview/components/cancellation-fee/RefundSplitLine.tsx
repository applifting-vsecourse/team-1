import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { RefundPreview } from "@/features/event-overview/api/payments"

export function RefundSplitLine({ split }: { split: RefundPreview }) {
  const { t } = useTranslation("economics")
  // Without an overpayment the dialog description already shows the starting kept amount.
  const hasOverpayment = split.overpaymentCzk > 0
  return (
    <p
      aria-live="polite"
      className={hasOverpayment ? undefined : "text-sm text-muted-foreground"}
    >
      {hasOverpayment
        ? t("cancellationFee.refundSplit", {
            overpaymentFrom: formatCzk(split.overpaymentCzk),
            overpaymentTo: formatCzk(split.overpaymentAfterCzk),
            keptFrom: formatCzk(split.retainedCzk),
            keptTo: formatCzk(split.retainedAfterCzk),
          })
        : t("cancellationFee.keptAfter", { amount: formatCzk(split.retainedAfterCzk) })}
    </p>
  )
}
