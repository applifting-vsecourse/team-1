import { useTranslation } from "react-i18next"

import { ExpandableRow } from "@/components/molecules/ExpandableRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import { formatCzk } from "@/lib/money"

import type { MyApplication } from "@/features/participant/api/applications"
import {
  PaymentCredentials,
  type PaymentQrState,
} from "@/features/participant/components/PaymentCredentials"
import { TermPaymentRow } from "@/features/participant/components/TermPaymentRow"

/**
 * „Platby“: the whole application first — what is due, what is paid and the summary variable
 * symbol, with the account and the QR of the whole debt — then each confirmed term with its own
 * symbol (D-132). The QR exists only while something is owed.
 */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271, bez dluhu: 28130-14148 / 28130-14662, rozbalené: 28130-15493 / 28130-16023)
export function PaymentsSection({
  application,
  isSummaryOpen,
  onSummaryOpenChange,
  summaryQr,
}: {
  application: MyApplication
  isSummaryOpen: boolean
  onSummaryOpenChange: (open: boolean) => void
  summaryQr: PaymentQrState
}) {
  const { t } = useTranslation("participant")
  const details = application.paymentDetails
  if (!details) return null
  const { payableCzk, variableSymbol } = details.summary
  const hasOverpayment = details.terms.some(({ owedCzk }) => owedCzk < 0)

  return (
    <PageSection
      id="payments"
      title={t("detail.sections.payments")}
    >
      <RowList>
        <ExpandableRow
          title={t("paymentsSection.wholeApplication")}
          isOpen={isSummaryOpen}
          onOpenChange={onSummaryOpenChange}
          description={[
            t("paymentsSection.amountDue", { amount: formatCzk(application.amountDueCzk) }),
            t("paymentsSection.paid", { amount: formatCzk(application.amountPaidCzk) }),
            t("paymentsSection.vs", { vs: variableSymbol }),
          ].join(" · ")}
          status={
            payableCzk > 0 ? (
              <span>{t("paymentsSection.remaining", { amount: formatCzk(payableCzk) })}</span>
            ) : null
          }
        >
          {payableCzk > 0 ? (
            <>
              <PaymentCredentials
                bankAccount={details.bankAccount}
                variableSymbol={variableSymbol}
                qrAmountCzk={payableCzk}
                eventName={application.eventName}
                qrState={summaryQr}
              />
              {hasOverpayment ? (
                <p className="py-2 text-sm">{t("payment.overpaymentNotTransferred")}</p>
              ) : null}
            </>
          ) : null}
        </ExpandableRow>
        {details.terms.map((payment) => (
          <TermPaymentRow
            key={payment.termId}
            application={application}
            payment={payment}
          />
        ))}
      </RowList>
    </PageSection>
  )
}
