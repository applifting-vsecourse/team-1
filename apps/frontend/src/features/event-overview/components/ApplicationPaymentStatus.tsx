import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { APPLICATION_PAYMENT_LABEL } from "@/features/event-overview/lib/application-status-labels"

export function ApplicationPaymentStatus({ application }: { application: ListedApplication }) {
  const { t } = useTranslation("eventOverview")
  return (
    <Badge
      variant={
        // Unpaid and partly paid are critical: a full red / amber fill (user decision 2026-11-29).
        application.paymentStatus === "PAID"
          ? "success"
          : application.paymentStatus === "UNPAID"
            ? "critical"
            : application.paymentStatus === "PARTIALLY_PAID"
              ? "attention"
              : application.paymentStatus === "OVERPAID"
                ? "warning"
                : "secondary"
      }
    >
      {t(`applications.${APPLICATION_PAYMENT_LABEL[application.paymentStatus]}`)}
    </Badge>
  )
}
