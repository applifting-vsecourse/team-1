import { useTranslation } from "react-i18next"

import { CopyButton } from "@/components/atoms/CopyButton"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Card } from "@/components/ui/card"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { SummaryItem } from "@/features/event-overview/components/PaymentSummaryItem"

/** What the whole application owes and has paid, with the account the payments go to. */
export function ApplicationPaymentSummary({ application }: { application: PaymentApplication }) {
  const { t } = useTranslation(["eventOverview", "common"])
  return (
    <Card
      role="group"
      aria-label={t("payment.wholeApplicationTitle")}
      className="gap-3 p-4"
    >
      <h3 className="text-lg font-semibold tracking-tight">{t("payment.wholeApplicationTitle")}</h3>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryItem label={t("payment.due")}>
          <MoneyAmount amountCzk={application.amountDueCzk} />
        </SummaryItem>
        <SummaryItem label={t("payment.paid")}>
          <MoneyAmount amountCzk={application.amountPaidCzk} />
        </SummaryItem>
        <SummaryItem label={t("payment.remainingToPay")}>
          <MoneyAmount amountCzk={application.payableCzk} />
        </SummaryItem>
        <SummaryItem
          label={t("common:termPayment.account")}
          className="col-span-2 lg:col-span-1"
        >
          <span className="flex items-center gap-1">
            <span className="min-w-0 wrap-anywhere">{application.bankAccount}</span>
            {application.bankAccount ? (
              <CopyButton
                value={application.bankAccount}
                label={t("common:clipboard.copyAccount")}
              />
            ) : null}
          </span>
        </SummaryItem>
        {/* The whole application's overpayment is exact only when no term still owes. */}
        {application.payableCzk === 0 && application.amountOwedCzk < 0 ? (
          <SummaryItem label={t("payment.overpaid")}>
            <MoneyAmount amountCzk={-application.amountOwedCzk} />
          </SummaryItem>
        ) : null}
      </dl>
    </Card>
  )
}
