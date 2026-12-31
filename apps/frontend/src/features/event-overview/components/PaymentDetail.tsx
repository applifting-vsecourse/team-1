import { useRef, useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { CopyButton } from "@/components/atoms/CopyButton"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PageSection } from "@/components/molecules/PageSection"
import { TermPaymentCards } from "@/components/molecules/TermPaymentCard"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termLine, termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type {
  Payment,
  PaymentApplication,
  PaymentTerm,
} from "@/features/event-overview/api/payments"
import { CancellationFeeDialog } from "@/features/event-overview/components/cancellation-fee/CancellationFeeDialog"
import { DeleteCancellationFeeDialog } from "@/features/event-overview/components/cancellation-fee/DeleteCancellationFeeDialog"
import { RetainedRefundDialog } from "@/features/event-overview/components/cancellation-fee/RetainedRefundDialog"
import { OrganizerTermPaymentCard } from "@/features/event-overview/components/OrganizerTermPaymentCard"
import { PaymentCancellation } from "@/features/event-overview/components/PaymentCancellation"
import { PaymentCorrection } from "@/features/event-overview/components/PaymentCorrection"
import { PaymentEditor, type RecordType } from "@/features/event-overview/components/PaymentEditor"
import { SummaryItem } from "@/features/event-overview/components/PaymentSummaryItem"
import { RowActionsMenu } from "@/features/event-overview/components/RowActionsMenu"
import { useReturnFocus } from "@/features/event-overview/hooks/useReturnFocus"

/** Needs attention first, then the paid terms, then the waitlisted ones. */
const cardRank = (term: PaymentTerm): number =>
  term.status === "WAITLISTED" ? 2 : term.paymentStatus === "PAID" ? 1 : 0

/** Confirmed and waitlisted terms, and any other term that holds money (so it is never hidden). */
const isShown = (term: PaymentTerm): boolean =>
  term.status === "CONFIRMED" || term.status === "WAITLISTED" || term.paidCzk !== 0

// Figma (Design system v2): Detail přihlášky · Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28358-40487 (360 px: 28358-41006)
// Figma v2: US-111 Detail plateb · dva přeplatky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21524-71534 (360 px: node-id=21524-71833)
// Figma v2: US-111 Detail plateb · dluh po termínech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21524-70991 (360 px: node-id=21524-71302)
// Figma v2: US-112 Historie plateb · akce Upravit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21569-72401 (360 px: node-id=21569-72747)
export function PaymentDetail({
  query: { data, isPending, error, refetch },
}: {
  query: UseQueryResult<PaymentApplication>
}) {
  const { t } = useTranslation(["eventOverview", "common"])
  // The record dialog: for one term or the whole application, opened on a payment or a refund.
  const [editor, setEditor] = useState<{ term?: PaymentTerm; type: RecordType } | null>(null)
  // The kept amount of a cancelled term: written or edited, deleted, or partly given back.
  const [fee, setFee] = useState<{
    term: PaymentTerm
    action: "write" | "edit" | "refund" | "delete"
  } | null>(null)
  const [paymentToCancel, setPaymentToCancel] = useState<Payment | null>(null)
  const [paymentToCorrect, setPaymentToCorrect] = useState<Payment | null>(null)
  const historyRef = useRef<HTMLHeadingElement>(null)
  const focus = useReturnFocus(historyRef)
  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("payment.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  const terms = data.terms.filter(isShown).sort((a, b) => cardRank(a) - cardRank(b))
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
      {terms.length > 0 ? (
        <Card
          role="group"
          aria-label={t("payment.wholeApplicationTitle")}
          className="gap-3 p-4"
        >
          <h3 className="text-lg font-semibold tracking-tight">
            {t("payment.wholeApplicationTitle")}
          </h3>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryItem label={t("payment.due")}>
              <MoneyAmount amountCzk={data.amountDueCzk} />
            </SummaryItem>
            <SummaryItem label={t("payment.paid")}>
              <MoneyAmount amountCzk={data.amountPaidCzk} />
            </SummaryItem>
            <SummaryItem label={t("payment.remainingToPay")}>
              <MoneyAmount amountCzk={data.payableCzk} />
            </SummaryItem>
            <SummaryItem
              label={t("common:termPayment.account")}
              className="col-span-2 lg:col-span-1"
            >
              <span className="flex items-center gap-1">
                <span className="min-w-0 wrap-anywhere">{data.bankAccount}</span>
                {data.bankAccount ? (
                  <CopyButton
                    value={data.bankAccount}
                    label={t("common:clipboard.copyAccount")}
                  />
                ) : null}
              </span>
            </SummaryItem>
            {/* The whole application's overpayment is exact only when no term still owes. */}
            {data.payableCzk === 0 && data.amountOwedCzk < 0 ? (
              <SummaryItem label={t("payment.overpaid")}>
                <MoneyAmount amountCzk={-data.amountOwedCzk} />
              </SummaryItem>
            ) : null}
          </dl>
        </Card>
      ) : null}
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
        // A refund of an overpayment (Figma "Akce plateb"); „Zapsat platbu“ is the page's main action.
        <div className="flex flex-col gap-1">
          <Button
            variant="ghost"
            size="lg"
            disabled={!hasOverpayment}
            aria-describedby={hasOverpayment ? undefined : "refund-unavailable"}
            onClick={() => setEditor({ type: "refund" })}
          >
            {t("payment.recordRefundAction")}
          </Button>
          {hasOverpayment ? null : (
            <p
              id="refund-unavailable"
              className="text-center text-sm text-muted-foreground"
            >
              {t("payment.refundUnavailableHint")}
            </p>
          )}
        </div>
      ) : null}
      <Card className="gap-3 p-4">
        <h3
          ref={historyRef}
          tabIndex={-1}
          className="text-xl font-bold tracking-tight md:text-2xl"
        >
          {t("payment.history")}
        </h3>
        {data.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("payment.empty")}</p>
        ) : (
          <PaymentHistory
            label={t("payment.history")}
            payments={data.payments}
            terms={data.terms}
            onCancel={(payment, trigger) => {
              focus.remember(trigger)
              setPaymentToCancel(payment)
            }}
            onCorrect={(payment, trigger) => {
              focus.remember(trigger)
              setPaymentToCorrect(payment)
            }}
          />
        )}
      </Card>
      {paymentToCancel ? (
        <PaymentCancellation
          application={data}
          payment={paymentToCancel}
          onClose={() => {
            setPaymentToCancel(null)
            focus.restore()
          }}
        />
      ) : null}
      {paymentToCorrect ? (
        <PaymentCorrection
          application={data}
          payment={paymentToCorrect}
          onClose={() => {
            setPaymentToCorrect(null)
            focus.restore()
          }}
        />
      ) : null}
      {fee && (fee.action === "write" || fee.action === "edit") ? (
        <CancellationFeeDialog
          application={data}
          term={fee.term}
          onDelete={
            fee.action === "edit" ? () => setFee({ term: fee.term, action: "delete" }) : undefined
          }
          onClose={() => setFee(null)}
        />
      ) : null}
      {fee?.action === "delete" ? (
        <DeleteCancellationFeeDialog
          application={data}
          term={fee.term}
          onClose={() => setFee(null)}
        />
      ) : null}
      {fee?.action === "refund" ? (
        <RetainedRefundDialog
          application={data}
          term={fee.term}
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

/** One line per term a receipt was split to: type and amount, the term, who recorded it and when. */
function PaymentHistory({
  label,
  payments,
  terms,
  onCancel,
  onCorrect,
}: {
  label: string
  payments: Payment[]
  terms: PaymentTerm[]
  onCancel: (payment: Payment, trigger: HTMLElement) => void
  onCorrect: (payment: Payment, trigger: HTMLElement) => void
}) {
  const { t } = useTranslation("eventOverview")
  const lines = payments.flatMap((payment) =>
    payment.rows.map((row) => ({
      payment,
      amountCzk: row.amountCzk,
      term: terms.find((candidate) => candidate.termId === row.termId),
    })),
  )

  return (
    <ul
      aria-label={label}
      className="flex flex-col"
    >
      {lines.map(({ payment, amountCzk, term }) => (
        <li
          key={`${payment.id}-${term?.termId ?? amountCzk}`}
          className={cn(
            "flex items-center justify-between gap-3 border-t py-3 first:border-t-0 first:pt-0 last:pb-0",
            payment.cancelledAt && "text-muted-foreground",
          )}
        >
          <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
            <p>
              {t(amountCzk < 0 ? "payment.refundMethod" : "payment.manual")} ·{" "}
              <MoneyAmount
                amountCzk={amountCzk}
                className={cn(amountCzk < 0 && "text-status-warning")}
              />
              {payment.cancelledAt ? (
                <span className="ml-2 text-sm text-muted-foreground">
                  {t(
                    payments.some((item) => item.correctsReceiptId === payment.id)
                      ? "payment.correctedOriginal"
                      : "payment.cancelledHistory",
                  )}
                </span>
              ) : payment.correctsReceiptId ? (
                <span className="ml-2 text-sm text-muted-foreground">
                  {t("payment.correctionHistory")}
                </span>
              ) : null}
            </p>
            {term ? <p className="text-sm text-muted-foreground">{termLine(term)}</p> : null}
            <p className="text-sm text-muted-foreground">
              {t("payment.recordedBy", {
                name: payment.recordedByName,
                date: formatDateTime(payment.createdAt),
              })}
            </p>
          </div>
          {payment.cancelledAt ? null : (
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
                  onSelect: (trigger) => onCorrect(payment, trigger),
                },
              ]}
              destructive={{
                label: t("payment.cancelRecord"),
                onSelect: (trigger) => onCancel(payment, trigger),
              }}
            />
          )}
        </li>
      ))}
    </ul>
  )
}
