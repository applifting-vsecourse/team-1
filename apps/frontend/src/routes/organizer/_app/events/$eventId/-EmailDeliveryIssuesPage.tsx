import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

import { emailDeliveryIssuesQueryOptions } from "@/features/event-overview/api/email-delivery-issues"
import { EmailDeliveryIssuesList } from "@/features/event-overview/components/EmailDeliveryIssues/EmailDeliveryIssuesList"
import { EmailDeliveryIssuesTable } from "@/features/event-overview/components/EmailDeliveryIssues/EmailDeliveryIssuesTable"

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
          <EmailDeliveryIssuesTable
            eventId={eventId}
            issues={data}
          />
          <EmailDeliveryIssuesList
            eventId={eventId}
            issues={data}
          />
        </Card>
      )}
    </section>
  )
}
