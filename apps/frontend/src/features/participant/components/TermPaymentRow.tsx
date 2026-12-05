import { useTranslation } from "react-i18next"

import { ExpandableRow } from "@/components/molecules/ExpandableRow"
import { Badge } from "@/components/ui/badge"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import type { MyApplication, TermPayment } from "@/features/participant/api/applications"
import { PaymentCredentials } from "@/features/participant/components/PaymentCredentials"
import { SimulatePaymentButton } from "@/features/participant/components/SimulatePaymentButton"

const badgeVariant = {
  NOTHING_DUE: "secondary",
  UNPAID: "critical",
  PARTIALLY_PAID: "attention",
  PAID: "success",
  OVERPAID: "warning",
} as const

/** One confirmed term in „Platby“: what is due and left, opened to its own variable symbol, account and QR. */
export function TermPaymentRow({
  application,
  payment,
}: {
  application: MyApplication
  payment: TermPayment
}) {
  const { t } = useTranslation("participant")
  const details = application.paymentDetails!
  const term = application.terms.find(({ termId }) => termId === payment.termId)
  const hasDebt = payment.owedCzk > 0
  return (
    <ExpandableRow
      title={term ? termTitle(term) : payment.termId}
      description={t("paymentsSection.amountDue", { amount: formatCzk(payment.dueCzk) })}
      status={
        <>
          {payment.paymentStatus === "NOTHING_DUE" ? null : (
            <Badge variant={badgeVariant[payment.paymentStatus]}>
              {t(`paymentStatus.${payment.paymentStatus}`)}
            </Badge>
          )}
          {hasDebt ? (
            <span>{t("paymentsSection.remaining", { amount: formatCzk(payment.owedCzk) })}</span>
          ) : null}
        </>
      }
    >
      <PaymentCredentials
        isSymbolFirst
        bankAccount={details.bankAccount}
        variableSymbol={payment.variableSymbol}
        qrAmountCzk={payment.owedCzk}
        eventName={application.eventName}
      />
      {application.canSimulatePayment && hasDebt ? (
        <SimulatePaymentButton
          applicationId={application.id}
          termId={payment.termId}
          amountCzk={payment.owedCzk}
        />
      ) : null}
    </ExpandableRow>
  )
}
