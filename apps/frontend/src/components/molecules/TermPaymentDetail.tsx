import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import type { TermPaymentCardProps } from "@/components/molecules/TermPaymentCard"
import { TermPaymentCopyRow } from "@/components/molecules/TermPaymentCopyRow"
import { TermPaymentRow } from "@/components/molecules/TermPaymentRow"
import { formatDateInAppZone } from "@/lib/date"
import { cn } from "@/lib/utils"

type TermPaymentDetailProps = Pick<
  TermPaymentCardProps,
  | "status"
  | "dueCzk"
  | "paidCzk"
  | "owedCzk"
  | "bankAccount"
  | "variableSymbol"
  | "paymentDeadline"
  | "qr"
  | "note"
>

/** The amounts of a term and, while there is something to pay or paid, the payment details. */
export function TermPaymentDetail({
  status,
  dueCzk,
  paidCzk,
  owedCzk,
  bankAccount,
  variableSymbol,
  paymentDeadline,
  qr,
  note,
}: TermPaymentDetailProps) {
  const { t } = useTranslation("common")
  // The participant's cards (with a payment QR) stack label over value; the organizer's keep the rows.
  const isStacked = qr !== undefined

  return (
    <>
      <dl className="flex flex-col gap-2 text-sm">
        <TermPaymentRow label={t("termPayment.due")}>
          <MoneyAmount amountCzk={dueCzk} />
        </TermPaymentRow>
        <TermPaymentRow label={t("termPayment.paid")}>
          <MoneyAmount amountCzk={paidCzk} />
        </TermPaymentRow>
        <TermPaymentRow
          label={t(owedCzk < 0 ? "termPayment.overpaid" : "termPayment.owed")}
          isLarge
        >
          <MoneyAmount amountCzk={Math.abs(owedCzk)} />
        </TermPaymentRow>
      </dl>
      {status === "UNPAID" || status === "PARTIALLY_PAID" || status === "PAID" ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium">{t("termPayment.paymentDetails")}</h4>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <dl
              className={cn(
                "flex flex-col text-sm sm:min-w-0 sm:flex-1",
                isStacked ? "gap-3" : "gap-2",
              )}
            >
              {owedCzk > 0 ? (
                <TermPaymentCopyRow
                  isStacked={isStacked}
                  label={t("termPayment.owed")}
                  value={String(owedCzk)}
                  copyLabel={t("clipboard.copyAmount")}
                >
                  <MoneyAmount amountCzk={owedCzk} />
                </TermPaymentCopyRow>
              ) : null}
              <TermPaymentCopyRow
                isStacked={isStacked}
                label={t("termPayment.account")}
                value={bankAccount}
                copyLabel={t("clipboard.copyAccount")}
              >
                <span className="break-all">{bankAccount}</span>
              </TermPaymentCopyRow>
              <TermPaymentCopyRow
                isStacked={isStacked}
                label={t("termPayment.variableSymbol")}
                value={variableSymbol}
                copyLabel={t("clipboard.copyVariableSymbol")}
              >
                <span className="break-all">{variableSymbol}</span>
              </TermPaymentCopyRow>
              {owedCzk > 0 && paymentDeadline ? (
                <div
                  className={
                    isStacked ? "flex flex-col" : "flex items-center justify-between gap-4 py-2"
                  }
                >
                  <dt className="text-muted-foreground">{t("termPayment.deadline")}</dt>
                  <dd className="text-base">{formatDateInAppZone(paymentDeadline)}</dd>
                </div>
              ) : null}
            </dl>
            {owedCzk > 0 && qr ? <div className="flex shrink-0 justify-center">{qr}</div> : null}
          </div>
        </div>
      ) : null}
      {note}
    </>
  )
}
