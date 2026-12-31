import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { paymentQueryOptions } from "@/features/event-overview/api/payments"

/** Whose records the access page lists; empty until the application is loaded (or may not be). */
export function HealthAccessSubtitle({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("eventOverview")
  const { data, isSuccess } = useQuery(paymentQueryOptions(applicationId))
  // A refused refetch keeps the earlier data; the name must go with the access.
  if (!isSuccess) return null
  return (
    // A long surname without a space must not widen the page on a phone.
    <span className="wrap-anywhere">
      {data.firstName} {data.lastName} · {t("payment.applicationCode", { code: data.code })}
    </span>
  )
}
