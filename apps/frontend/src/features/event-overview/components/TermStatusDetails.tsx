import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { PaymentTerm } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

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
  const amounts = {
    occupied: term.occupied,
    capacity: term.capacity,
    price: formatCzk(term.priceCzk),
    paid: formatCzk(payment?.paidCzk ?? 0),
    debt: formatCzk(term.debtCzk),
  }
  return (
    <div className="flex flex-col gap-1">
      {term.status === "WAITLISTED" && term.waitlistPosition !== null ? (
        <p className="text-sm font-bold">
          {t("termStatus.waitlistPosition", { position: term.waitlistPosition })}
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {t(
          !hasPayments
            ? isCancelled
              ? "termStatus.summaryPriceOnly"
              : isConfirmed
                ? "termStatus.summaryNoPayments"
                : "termStatus.summaryOccupancy"
            : isCancelled
              ? payment
                ? "termStatus.summaryCancelled"
                : "termStatus.summaryPriceOnly"
              : isConfirmed
                ? payment
                  ? "termStatus.summaryWithPaid"
                  : "termStatus.summary"
                : "termStatus.summaryWithoutPrice",
          amounts,
        )}
      </p>
    </div>
  )
}
