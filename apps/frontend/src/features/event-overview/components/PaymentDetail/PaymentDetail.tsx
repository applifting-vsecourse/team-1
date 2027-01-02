import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LinkRow } from "@/components/molecules/LinkRow"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import { TermPaymentCards } from "@/components/molecules/TermPaymentCard"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { OrganizerTermPaymentCard } from "@/features/event-overview/components/OrganizerTermPaymentCard"
import { ApplicationPaymentSummary } from "@/features/event-overview/components/PaymentDetail/ApplicationPaymentSummary"
import {
  CancellationFeeDialogs,
  type CancellationFeeAction,
} from "@/features/event-overview/components/PaymentDetail/CancellationFeeDialogs"
import { shownPaymentTerms } from "@/features/event-overview/components/PaymentDetail/lib/shown-payment-terms"
import { RefundAction } from "@/features/event-overview/components/PaymentDetail/RefundAction"
import type { RecordType } from "@/features/event-overview/components/PaymentEditor/lib/payment-editor"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor/PaymentEditor"
import { paymentLines } from "@/features/event-overview/components/PaymentHistoryLog/lib/payment-lines"

// Figma (Design system v2): Detail přihlášky · Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-83088 (360 px: 28474-83666)
// Figma v2: US-111 Detail plateb · dva přeplatky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21524-71534 (360 px: node-id=21524-71833)
// Figma v2: US-111 Detail plateb · dluh po termínech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21524-70991 (360 px: node-id=21524-71302)
export function PaymentDetail({
  query: { data, isPending, error, refetch },
  ...returnSearch
}: ApplicationReturnSearch & {
  query: UseQueryResult<PaymentApplication>
}) {
  const { t } = useTranslation(["eventOverview", "common"])
  // The record dialog: for one term or the whole application, opened on a payment or a refund.
  const [editor, setEditor] = useState<{ term?: PaymentTerm; type: RecordType } | null>(null)
  const [fee, setFee] = useState<{
    term: PaymentTerm
    action: CancellationFeeAction
  } | null>(null)
  if (isPending) return <LoadingState />
  // The dialogs below also hold drafts and writes whose outcome is still being verified.
  if (!data) {
    return (
      <ErrorState
        title={t("payment.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  const terms = shownPaymentTerms(data.terms)
  // A term the backend reports an overpayment for is refunded, not paid.
  const hasOverpayment = data.refundableTermId !== null
  const hasConfirmedTerm = data.terms.some((term) => term.status === "CONFIRMED")

  return (
    <PageSection
      id="payments"
      title={t("detail.sections.payments")}
    >
      <Seo title={t("payment.title")} />
      {/* Nothing to pay without a confirmed term: record a payment once a place is confirmed. */}
      {hasConfirmedTerm ? null : (
        <Alert className="border-status-info bg-status-info-bg">
          <AlertTitle className="line-clamp-none">{t("payment.nothingDueTitle")}</AlertTitle>
          <AlertDescription>{t("payment.nothingDueDescription")}</AlertDescription>
        </Alert>
      )}
      {terms.length > 0 ? <ApplicationPaymentSummary application={data} /> : null}
      <TermPaymentCards
        headingLevel="h3"
        shouldStretch
      >
        {terms.map((term) => (
          <OrganizerTermPaymentCard
            key={term.termId}
            term={term}
            application={data}
            onRecord={(type) => setEditor({ term, type })}
            onCancellationFee={(action) => setFee({ term, action })}
          />
        ))}
      </TermPaymentCards>
      {hasConfirmedTerm || hasOverpayment ? (
        <RefundAction
          hasOverpayment={hasOverpayment}
          onRefund={() => setEditor({ type: "refund" })}
        />
      ) : null}
      <RowList>
        <LinkRow
          title={t("payment.history")}
          description={t("history.count", { count: paymentLines(data).length })}
          link={{
            to: ROUTES.organizer.applicationPaymentHistory,
            params: { eventId: data.eventId, applicationId: data.id },
            search: returnSearch,
          }}
        />
      </RowList>
      {fee ? (
        <CancellationFeeDialogs
          application={data}
          term={fee.term}
          action={fee.action}
          onDelete={(term) => setFee({ term, action: "delete" })}
          onClose={() => setFee(null)}
        />
      ) : null}
      {editor ? (
        <PaymentEditor
          application={data}
          term={editor.term}
          initialType={editor.type}
          onClose={() => setEditor(null)}
        />
      ) : null}
    </PageSection>
  )
}
