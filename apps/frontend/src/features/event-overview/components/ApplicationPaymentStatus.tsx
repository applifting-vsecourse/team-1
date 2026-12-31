import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { paymentStatusBadge } from "@/lib/payment-status-badge"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { OverpaymentTooltip } from "@/features/event-overview/components/OverpaymentTooltip"
import { APPLICATION_PAYMENT_LABEL } from "@/features/event-overview/lib/application-status-labels"
import { settledPaymentStatus } from "@/features/event-overview/lib/settled-payment-status"

// Figma (Design system v2): Přihlášky · přeplatek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-95870 (360 px: 28384-95973)
/** Shown beside a confirmed term, and for any other one that holds an overpayment. */
export function ApplicationPaymentStatus({ application }: { application: ListedApplication }) {
  const { t } = useTranslation("eventOverview")
  const isOverpaid = application.paymentStatus === "OVERPAID"
  if (!isOverpaid && !application.terms.some((term) => term.status === "CONFIRMED")) return null

  const status = settledPaymentStatus(application.paymentStatus, application.amountDueCzk)
  return (
    <span className="flex items-center gap-1">
      <Badge variant={paymentStatusBadge[status]}>
        {t(`applications.${APPLICATION_PAYMENT_LABEL[status]}`)}
      </Badge>
      {/* Held also without an overpayment, so the card wraps the same in both states. */}
      <span className="flex w-8 shrink-0">
        {isOverpaid ? <OverpaymentTooltip amountCzk={application.amountOverpaidCzk} /> : null}
      </span>
    </span>
  )
}
