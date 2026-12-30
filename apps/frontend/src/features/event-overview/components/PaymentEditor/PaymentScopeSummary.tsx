import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"
import { termDates } from "@/lib/term-label"

import type { PaymentTerm } from "@/features/event-overview/api/payments"
import type { paymentScope } from "@/features/event-overview/components/PaymentEditor/lib/payment-editor"

export function PaymentScopeSummary({
  scope,
  term,
  isRefund,
  isFromPayments,
  overpayment,
}: {
  scope: ReturnType<typeof paymentScope>
  term: PaymentTerm | undefined
  isRefund: boolean
  isFromPayments: boolean
  overpayment: number
}) {
  const { t } = useTranslation("eventOverview")
  if (isRefund) {
    return term ? (
      <p className="-mt-2 text-sm text-muted-foreground">
        {termDates(term)} · {t("payment.refundTermLimit", { amount: formatCzk(overpayment) })}
      </p>
    ) : null
  }
  const summaryRows: [string, string][] = [
    [t("payment.editorDue"), formatCzk(scope.due)],
    [t("payment.paidSoFar"), formatCzk(scope.paid)],
    [
      t(
        scope.owed < 0
          ? "payment.overpaid"
          : isFromPayments
            ? "paymentsOverview.debt"
            : "payment.remainingToPay",
      ),
      formatCzk(Math.abs(scope.owed)),
    ],
  ]
  return isFromPayments ? (
    <div className="flex flex-col gap-1 text-sm">
      {summaryRows.map(([label, value]) => (
        <p key={label}>
          {label}: {value}
        </p>
      ))}
    </div>
  ) : (
    <dl className="flex flex-col gap-1.5 rounded-lg bg-muted px-4 py-3 text-sm">
      {summaryRows.map(([label, value]) => (
        <div
          key={label}
          className="flex justify-between gap-4"
        >
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
