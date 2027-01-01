import { useTranslation } from "react-i18next"

import { formatDateInAppZone } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import type { PaymentTerm } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

// Figma: Splatnost u potvrzených termínů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-59222 (mobile 28422-59715)
export function TermStatusDetails({
  term,
  payment,
  hasPayments = true,
}: {
  term: TermStatusDetail
  payment: PaymentTerm | undefined
  /** The event has the Platby module; without it there is no paid amount or debt to show. */
  hasPayments?: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const isCancelled = term.status === "CANCELLED"
  const isConfirmed = term.status === "CONFIRMED"
  const position = term.status === "WAITLISTED" ? term.waitlistPosition : null
  const summary =
    !isConfirmed && !isCancelled
      ? hasPayments
        ? "termStatus.summaryWithoutPrice"
        : null
      : !hasPayments || (isCancelled && !payment)
        ? "termStatus.summaryPriceOnly"
        : isCancelled
          ? "termStatus.summaryCancelled"
          : payment
            ? "termStatus.summaryWithPaid"
            : "termStatus.summary"

  if (!summary && position === null) return null
  return (
    <div className="flex flex-col gap-1">
      {position !== null ? (
        <p className="text-sm font-bold">{t("termStatus.waitlistPosition", { position })}</p>
      ) : null}
      {summary ? (
        <p className="text-sm text-muted-foreground">
          {t(summary, {
            price: formatCzk(term.priceCzk),
            paid: formatCzk(payment?.paidCzk ?? 0),
            debt: formatCzk(term.debtCzk),
          })}
          {hasPayments && isConfirmed && term.debtCzk > 0 && payment?.paymentDueAt
            ? t("termStatus.deadline", { date: formatDateInAppZone(payment.paymentDueAt) })
            : null}
        </p>
      ) : null}
    </div>
  )
}
