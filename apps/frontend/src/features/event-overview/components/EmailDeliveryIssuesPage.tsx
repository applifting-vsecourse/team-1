import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate, formatTime } from "@/lib/date"

import {
  emailDeliveryIssuesQueryOptions,
  type EmailDeliveryIssue,
} from "@/features/event-overview/api/email-delivery-issues"

const changeMessage = {
  CONFIRMED: "confirmed",
  CONFIRMED_FROM_WAITLIST: "confirmed",
  WAITLISTED: "waitlisted",
  WAITLISTED_AFTER_CONFIRMED: "waitlisted",
  REJECTED: "rejected",
  CANCELLED: "applicationChange",
  NO_BED_FREED: "noBedFreed",
  CANCELLED_BY_ORGANIZER: "applicationChange",
  TERMS_CHANGED: "applicationChange",
} as const

function messageKey({ template, applicationChangeKind }: EmailDeliveryIssue) {
  if (template === "TERM_CANCELLED") return "termCancelled"
  if (template === "PAYMENT_RECEIVED") return "paymentReceived"
  if (template === "SUBMISSION_CONFIRMATION") return "submissionConfirmation"
  if (template === "CHANGE_REQUEST_STATUS") return "changeRequestStatus"
  if (template === "PAYMENT_CORRECTION") return "paymentCorrection"
  if (applicationChangeKind && Object.hasOwn(changeMessage, applicationChangeKind)) {
    return changeMessage[applicationChangeKind as keyof typeof changeMessage]
  }
  return "applicationChange"
}

// Figma: Nedoručené e-maily · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28040-19384
// Figma: Prázdný stav · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28040-20125
export function EmailDeliveryIssuesPage({ eventId }: { eventId: string }) {
  const { t } = useTranslation("eventOverview")
  const { data, isPending, error, refetch } = useQuery(emailDeliveryIssuesQueryOptions(eventId))

  return (
    <section className="flex flex-col gap-4">
      <BackLink
        to={ROUTES.organizer.event}
        params={{ eventId }}
      >
        {t("emailDeliveryIssues.back")}
      </BackLink>
      <h2 className="text-xl font-semibold">{t("emailDeliveryIssues.title")}</h2>
      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title={t("emailDeliveryIssues.loadFailed")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : data.length === 0 ? (
        <Card className="items-center p-8 text-center font-semibold">
          {t("emailDeliveryIssues.empty")}
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden p-0">
          <div className="hidden lg:block">
            <Table aria-label={t("emailDeliveryIssues.title")}>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[28%] pl-4">
                    {t("emailDeliveryIssues.recipient")}
                  </TableHead>
                  <TableHead className="w-[23%]">{t("emailDeliveryIssues.message")}</TableHead>
                  <TableHead>{t("emailDeliveryIssues.status")}</TableHead>
                  <TableHead>{t("emailDeliveryIssues.lastAttempt")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("emailDeliveryIssues.application")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((issue) => (
                  <TableRow key={issue.id}>
                    <TableCell className="pl-4 whitespace-normal">
                      <Recipient issue={issue} />
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {t(`emailDeliveryIssues.messages.${messageKey(issue)}`)}
                    </TableCell>
                    <TableCell>
                      <DeliveryStatus status={issue.status} />
                    </TableCell>
                    <TableCell>
                      <AttemptTime time={issue.lastAttemptAt} />
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <ApplicationLink
                        issue={issue}
                        eventId={eventId}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y lg:hidden">
            {data.map((issue) => (
              <li
                key={issue.id}
                className="flex flex-col gap-1 px-4 py-3 text-sm"
              >
                <Recipient issue={issue} />
                <p>{t(`emailDeliveryIssues.messages.${messageKey(issue)}`)}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <DeliveryStatus status={issue.status} />
                  <AttemptTime time={issue.lastAttemptAt} />
                </div>
                <ApplicationLink
                  issue={issue}
                  eventId={eventId}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  )
}

function Recipient({ issue }: { issue: EmailDeliveryIssue }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
      {issue.recipientName && <span className="font-semibold">{issue.recipientName}</span>}
      <span className={issue.recipientName ? "text-muted-foreground" : "font-semibold"}>
        {issue.recipient}
      </span>
    </div>
  )
}

function DeliveryStatus({ status }: { status: EmailDeliveryIssue["status"] }) {
  const { t } = useTranslation("eventOverview")
  return (
    <Badge variant={status === "FAILED" ? "danger" : "warning"}>
      {t(`emailDeliveryIssues.statuses.${status}`)}
    </Badge>
  )
}

function AttemptTime({ time }: { time: string }) {
  return (
    <time
      dateTime={time}
      className="text-muted-foreground"
    >
      {formatDate(time)} · {formatTime(time)}
    </time>
  )
}

function ApplicationLink({ issue, eventId }: { issue: EmailDeliveryIssue; eventId: string }) {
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
