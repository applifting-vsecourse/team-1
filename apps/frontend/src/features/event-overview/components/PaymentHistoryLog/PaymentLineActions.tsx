import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import type { Payment } from "@/features/event-overview/api/payments"
import type { PaymentLine } from "@/features/event-overview/components/PaymentHistoryLog/lib/payment-lines"
import { RowActionsMenu } from "@/features/event-overview/components/RowActionsMenu"

export type PaymentLineAction = "correct" | "cancel"

/** A cancelled record can be neither corrected nor cancelled again, so it has no menu. */
export function PaymentLineActions({
  line: { payment, amountCzk, term },
  onAction,
}: {
  line: PaymentLine
  onAction: (action: PaymentLineAction, payment: Payment, trigger: HTMLElement) => void
}) {
  const { t } = useTranslation("eventOverview")
  if (payment.cancelledAt) return null
  return (
    <RowActionsMenu
      label={t("rowActions", {
        name: [
          `${t(amountCzk < 0 ? "payment.refundMethod" : "payment.manual")} · ${formatCzk(amountCzk)}`,
          ...(term ? [termTitle(term)] : []),
        ].join(" · "),
      })}
      actions={[
        {
          label: t("payment.correctRecord"),
          onSelect: (trigger) => onAction("correct", payment, trigger),
        },
      ]}
      destructive={{
        label: t("payment.cancelRecord"),
        onSelect: (trigger) => onAction("cancel", payment, trigger),
      }}
    />
  )
}
