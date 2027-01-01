import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { formatDateRange } from "@/lib/date"
import { termName } from "@/lib/term-label"

import type { SubmittedApplication } from "@/features/application-form/api/submissionStatus"
import { BADGES } from "@/features/application-form/components/ApplicationSummary/constants"
import { hasPayableAmount } from "@/features/application-form/components/ApplicationSummary/lib/has-payable-amount"
import { PaymentRows } from "@/features/application-form/components/ApplicationSummary/PaymentRows"
import { SummaryRow } from "@/features/application-form/components/ApplicationSummary/SummaryRow"

/**
 * One participant's application (Cal.com What / When): the terms with their states and, once a
 * term is confirmed, the summary variable symbol of the application with the account and the QR.
 * Applications are paid separately, so every participant has their own block.
 */
export function ApplicationSummary({
  application,
  eventName,
}: {
  application: SubmittedApplication
  eventName: string
}) {
  const { t } = useTranslation("applicationForm")
  const { payment } = application

  return (
    <Card className="gap-0 px-4 py-2">
      <dl className="flex flex-col">
        <SummaryRow label={t("confirmation.summary.participant")}>
          {t("confirmation.summary.participantValue", {
            name: `${application.firstName} ${application.lastName}`,
            code: application.code,
          })}
        </SummaryRow>
        {application.terms.map((term, index) => {
          const badge = BADGES[term.status]
          return (
            <SummaryRow
              key={term.termId}
              label={t("confirmation.summary.term")}
              isLabelHidden={index > 0}
              aside={<Badge variant={badge.variant}>{t(badge.label)}</Badge>}
            >
              {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
              {/* Figma shows the date only; the name still tells two terms apart for a screen reader. */}
              {termName(term) ? <span className="sr-only"> · {termName(term)}</span> : null}
            </SummaryRow>
          )
        })}
        {payment ? (
          <SummaryRow label={t("confirmation.summary.amountDue")}>
            <MoneyAmount
              className="text-xl font-bold"
              amountCzk={payment.summary.payableCzk}
            />
          </SummaryRow>
        ) : null}
        {payment && hasPayableAmount(application) ? (
          <PaymentRows
            payment={payment}
            eventName={eventName}
          />
        ) : null}
      </dl>
    </Card>
  )
}
