import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import type { EmailDeliveryIssue } from "@/features/event-overview/api/email-delivery-issues"

export function EmailIssueApplicationLink({
  issue,
  eventId,
}: {
  issue: EmailDeliveryIssue
  eventId: string
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Button
      asChild
      variant="outline"
      className="min-h-control"
    >
      <Link
        to={ROUTES.organizer.application}
        params={{ eventId, applicationId: issue.applicationId }}
      >
        {t("emailDeliveryIssues.application")}
        <span className="sr-only"> · {issue.recipient}</span>
      </Link>
    </Button>
  )
}
