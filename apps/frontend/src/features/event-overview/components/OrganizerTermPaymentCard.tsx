import { useTranslation } from "react-i18next"

import { CopyButton } from "@/components/atoms/CopyButton"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { paymentStatusBadge } from "@/lib/payment-status-badge"
import { termDates, termName } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { OverpaymentTooltip } from "@/features/event-overview/components/OverpaymentTooltip"
import type { RecordType } from "@/features/event-overview/components/PaymentEditor/PaymentEditor"
import { PaymentReminderRow } from "@/features/event-overview/components/PaymentReminderRow"
import { SummaryItem } from "@/features/event-overview/components/PaymentSummaryItem"
import { settledPaymentStatus } from "@/features/event-overview/lib/settled-payment-status"

// Figma (Design system v2): Detail přihlášky · Platby · přeplatek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-95043 (360 px: 28384-95338)
// Figma (Design system v2): Karta platby · Šestý týden (zrušený termín) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28383-94756 (částečně ponecháno: 28132-34626)
// Figma (Design system v2): Karta platby · Letní týden · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28358-40869
export function OrganizerTermPaymentCard({
  term,
  application,
  onRecord,
  onCancellationFee,
}: {
  term: PaymentTerm
  application: PaymentApplication
  onRecord: (type: RecordType) => void
  onCancellationFee: (action: "write" | "edit" | "refund") => void
}) {
  const { t } = useTranslation(["eventOverview", "common", "economics"])
  const name = termName(term)
  const isUnpaidWaitlist = term.status === "WAITLISTED" && term.paidCzk === 0
  // A waitlisted term that holds money keeps its payment status (D-088).
  const status = isUnpaidWaitlist
    ? "WAITLISTED"
    : settledPaymentStatus(term.paymentStatus, term.dueCzk)
  const canRefund = term.refundableCzk > 0
  // A cancelled term holding money keeps part of it as income, or gives it back (D-266).
  const isCancelledWithMoney = term.status === "CANCELLED" && term.paidCzk !== 0
  // Reserve enough room for three unbroken currency amounts, including large overpayments.
  const hasLargeAmount = Math.max(term.dueCzk, term.paidCzk, Math.abs(term.owedCzk)) >= 100_000
  return (
    <Card className="@container min-w-0 gap-4 p-4 shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold wrap-anywhere">{name ?? termDates(term)}</h3>
          {name || isCancelledWithMoney ? (
            <p className="text-sm text-muted-foreground">
              {termDates(term)}
              {isCancelledWithMoney ? ` · ${t("eventOverview:termStatus.state.CANCELLED")}` : ""}
            </p>
          ) : null}
        </div>
        <span className="flex items-center gap-1">
          <Badge variant={paymentStatusBadge[status]}>
            {t(`common:termPayment.status.${status}`)}
          </Badge>
          {/* Held also without an overpayment, so the header wraps the same in both states. */}
          <span className="flex w-8 shrink-0">
            <OverpaymentTooltip amountCzk={term.refundableCzk} />
          </span>
        </span>
      </div>
      <dl
        className={cn(
          "grid gap-2",
          hasLargeAmount
            ? "@max-lg:*:flex-row @max-lg:*:items-baseline @max-lg:*:justify-between @lg:grid-cols-3"
            : "@max-2xs:*:flex-row @max-2xs:*:items-baseline @max-2xs:*:justify-between @2xs:grid-cols-3",
        )}
      >
        {isCancelledWithMoney ? null : (
          <SummaryItem label={t("payment.editorDue")}>
            <MoneyAmount amountCzk={term.dueCzk} />
          </SummaryItem>
        )}
        <SummaryItem label={t("common:termPayment.paid")}>
          <MoneyAmount amountCzk={term.paidCzk} />
        </SummaryItem>
        {isCancelledWithMoney ? (
          <SummaryItem label={t("economics:cancellationFee.kept")}>
            <MoneyAmount amountCzk={term.retainedCzk} />
          </SummaryItem>
        ) : null}
        <SummaryItem
          label={t(
            isCancelledWithMoney || term.owedCzk < 0 ? "payment.overpaid" : "payment.remaining",
          )}
        >
          <MoneyAmount
            amountCzk={isCancelledWithMoney ? term.refundableCzk : Math.abs(term.owedCzk)}
          />
        </SummaryItem>
      </dl>
      <dl className="flex items-center justify-between gap-2 border-t pt-2 text-sm">
        <dt className="text-muted-foreground">{t("common:termPayment.variableSymbol")}</dt>
        <dd className="flex min-w-0 items-center gap-1">
          <span className="min-w-0 wrap-anywhere">{term.variableSymbol}</span>
          <CopyButton
            value={term.variableSymbol}
            label={t("common:clipboard.copyVariableSymbol")}
          />
        </dd>
      </dl>
      <PaymentReminderRow
        term={term}
        application={application}
      />
      {isCancelledWithMoney ? (
        <div className="mt-auto flex flex-col gap-2 @lg:flex-row @lg:gap-3">
          {term.refundableCzk > 0 || term.retainedCzk > 0 ? (
            <Button
              variant="outline"
              size="lg"
              className="h-auto min-h-control w-full flex-1 whitespace-normal"
              onClick={() => onCancellationFee(term.retainedCzk > 0 ? "edit" : "write")}
            >
              {t(
                term.retainedCzk > 0
                  ? "economics:cancellationFee.editButton"
                  : "economics:cancellationFee.writeButton",
              )}
            </Button>
          ) : null}
          {canRefund || term.retainedCzk > 0 ? (
            <Button
              variant="outline"
              size="lg"
              className="h-auto min-h-control w-full flex-1 whitespace-normal"
              onClick={() =>
                // With a kept amount one refund covers both, so it has its own dialog (D-392).
                term.retainedCzk > 0 ? onCancellationFee("refund") : onRecord("refund")
              }
            >
              {t("payment.returnOverpayment")}
            </Button>
          ) : null}
        </div>
      ) : isUnpaidWaitlist ? (
        <p className="mt-auto flex min-h-control items-center text-sm text-muted-foreground">
          {t("payment.waitlistedRecordHint")}
        </p>
      ) : (
        <Button
          variant="outline"
          size="lg"
          className="mt-auto h-auto min-h-control w-full whitespace-normal"
          onClick={() => onRecord(canRefund ? "refund" : "payment")}
        >
          {t(canRefund ? "payment.returnOverpayment" : "payment.recordForTerm")}
        </Button>
      )}
    </Card>
  )
}
