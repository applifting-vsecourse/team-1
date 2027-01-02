import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import type { EmailDeliveryIssue } from "@/features/event-overview/api/email-delivery-issues"
import { EmailAttemptTime } from "@/features/event-overview/components/EmailDeliveryIssues/EmailAttemptTime"
import { EmailDeliveryStatus } from "@/features/event-overview/components/EmailDeliveryIssues/EmailDeliveryStatus"
import { EmailIssueApplicationLink } from "@/features/event-overview/components/EmailDeliveryIssues/EmailIssueApplicationLink"
import { EmailRecipient } from "@/features/event-overview/components/EmailDeliveryIssues/EmailRecipient"
import { emailMessageKey } from "@/features/event-overview/lib/email-message-key"

export function EmailDeliveryIssuesTable({
  eventId,
  issues,
}: {
  eventId: string
  issues: EmailDeliveryIssue[]
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="hidden lg:block">
      <Table aria-label={t("emailDeliveryIssues.title")}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[28%] pl-4">{t("emailDeliveryIssues.recipient")}</TableHead>
            <TableHead className="w-[23%]">{t("emailDeliveryIssues.message")}</TableHead>
            <TableHead>{t("emailDeliveryIssues.status")}</TableHead>
            <TableHead>
              {t(
                issues.some((issue) => issue.status === "RETURNED")
                  ? "emailDeliveryIssues.time"
                  : "emailDeliveryIssues.lastAttempt",
              )}
            </TableHead>
            <TableHead>
              <span className="sr-only">{t("emailDeliveryIssues.application")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {issues.map((issue) => (
            <TableRow key={issue.id}>
              <TableCell className="pl-4 whitespace-normal">
                <EmailRecipient issue={issue} />
              </TableCell>
              <TableCell className="whitespace-normal">
                {t(`emailDeliveryIssues.messages.${emailMessageKey(issue)}`)}
              </TableCell>
              <TableCell>
                <EmailDeliveryStatus status={issue.status} />
              </TableCell>
              <TableCell>
                <EmailAttemptTime time={issue.lastAttemptAt} />
              </TableCell>
              <TableCell className="pr-4 text-right">
                <EmailIssueApplicationLink
                  issue={issue}
                  eventId={eventId}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
