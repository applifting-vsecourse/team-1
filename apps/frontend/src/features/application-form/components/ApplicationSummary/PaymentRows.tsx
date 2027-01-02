import { useTranslation } from "react-i18next"

import { CopyButton } from "@/components/atoms/CopyButton"
import { PaymentQrDownload } from "@/components/molecules/PaymentQrDownload"
import { formatDateInAppZone } from "@/lib/date"
import { summaryPaymentSpayd } from "@/lib/payment-qr"

import type { SubmittedApplication } from "@/features/application-form/api/submissionStatus"
import { nearestDeadline } from "@/features/application-form/components/ApplicationSummary/lib/nearest-deadline"
import { SummaryRow } from "@/features/application-form/components/ApplicationSummary/SummaryRow"

/** Where and how to pay what is left: variable symbol, account and QR. */
export function PaymentRows({
  payment,
  eventName,
}: {
  payment: NonNullable<SubmittedApplication["payment"]>
  eventName: string
}) {
  const { t } = useTranslation(["applicationForm", "common"])
  const deadline = nearestDeadline(payment)
  return (
    <>
      <SummaryRow
        label={t("confirmation.summary.variableSymbol")}
        aside={
          <CopyButton
            value={payment.summary.variableSymbol}
            label={t("common:clipboard.copyVariableSymbol")}
          />
        }
      >
        {payment.summary.variableSymbol}
      </SummaryRow>
      <SummaryRow
        label={t("confirmation.summary.bankAccount")}
        aside={
          <CopyButton
            value={payment.bankAccount}
            label={t("common:clipboard.copyAccount")}
          />
        }
      >
        {payment.bankAccount}
      </SummaryRow>
      {deadline ? (
        <SummaryRow label={t("confirmation.summary.deadline")}>
          {formatDateInAppZone(deadline)}
        </SummaryRow>
      ) : null}
      <SummaryRow label={t("confirmation.summary.qr")}>
        <PaymentQrDownload
          layout="confirmation"
          spayd={summaryPaymentSpayd(
            payment.bankAccount,
            payment.summary.payableCzk,
            payment.summary.variableSymbol,
            eventName,
          )}
          variableSymbol={payment.summary.variableSymbol}
        />
      </SummaryRow>
    </>
  )
}
