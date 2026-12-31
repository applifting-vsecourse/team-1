import { useTranslation } from "react-i18next"

import type { PaymentApplication } from "@/features/event-overview/api/payments"

/** Whose records the access page lists. */
export function HealthAccessSubtitle({
  application,
}: {
  application: Pick<PaymentApplication, "firstName" | "lastName" | "code">
}) {
  const { t } = useTranslation("eventOverview")
  return (
    // A long surname without a space must not widen the page on a phone.
    <span className="wrap-anywhere">
      {application.firstName} {application.lastName} ·{" "}
      {t("payment.applicationCode", { code: application.code })}
    </span>
  )
}
