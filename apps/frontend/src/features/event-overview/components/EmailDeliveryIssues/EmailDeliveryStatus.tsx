import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { EmailDeliveryIssue } from "@/features/event-overview/api/email-delivery-issues"

export function EmailDeliveryStatus({ status }: { status: EmailDeliveryIssue["status"] }) {
  const { t } = useTranslation("eventOverview")
  return (
    <Badge variant={status === "FAILED" ? "danger" : "warning"}>
      {t(`emailDeliveryIssues.statuses.${status}`)}
    </Badge>
  )
}
