import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { paymentQueryOptions } from "@/features/event-overview/api/payments"

/** Whose records the access page lists; empty until the application is loaded (or may not be). */
export function HealthAccessSubtitle({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("eventOverview")
  const { data } = useQuery(paymentQueryOptions(applicationId))
  if (!data) return null
  return `${data.firstName} ${data.lastName} · ${t("payment.applicationCode", { code: data.code })}`
}
