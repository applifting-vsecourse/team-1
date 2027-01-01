import { useTranslation } from "react-i18next"

import type { EmailDeliveryIssue } from "@/features/event-overview/api/email-delivery-issues"
import { EmailAttemptTime } from "@/features/event-overview/components/EmailDeliveryIssues/EmailAttemptTime"
import { EmailDeliveryStatus } from "@/features/event-overview/components/EmailDeliveryIssues/EmailDeliveryStatus"
import { EmailIssueApplicationLink } from "@/features/event-overview/components/EmailDeliveryIssues/EmailIssueApplicationLink"
import { EmailRecipient } from "@/features/event-overview/components/EmailDeliveryIssues/EmailRecipient"
import { emailMessageKey } from "@/features/event-overview/lib/email-message-key"

/** The same rows as the table, stacked for a screen below `lg`. */
export function EmailDeliveryIssuesList({
  eventId,
  issues,
}: {
  eventId: string
  issues: EmailDeliveryIssue[]
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <ul className="divide-y lg:hidden">
      {issues.map((issue) => (
        <li
          key={issue.id}
          className="flex flex-col gap-1 px-4 py-3 text-sm"
        >
          <EmailRecipient issue={issue} />
          <p>{t(`emailDeliveryIssues.messages.${emailMessageKey(issue)}`)}</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <EmailDeliveryStatus status={issue.status} />
            <EmailAttemptTime time={issue.lastAttemptAt} />
          </div>
          <EmailIssueApplicationLink
            issue={issue}
            eventId={eventId}
          />
        </li>
      ))}
    </ul>
  )
}
