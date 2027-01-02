import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { LinkRow } from "@/components/molecules/LinkRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import type { HistoryPage } from "@/features/event-overview/api/applicationHistory"
import type { HealthAccessPage } from "@/features/event-overview/api/healthAccessLog"
import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { ParticipantDetails } from "@/features/event-overview/components/ParticipantDetails"

// Figma (Design system v2): Detail přihlášky · Údaje účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-83088 (360 px: node-id=28474-83666)
export function ApplicationParticipant({
  application,
  history,
  healthAccess,
  ...returnSearch
}: ApplicationReturnSearch & {
  application: PaymentApplication
  history: UseQueryResult<HistoryPage>
  /** Only with the documents and logistics module on: the restrictions belong to it. */
  healthAccess?: UseQueryResult<HealthAccessPage>
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <PageSection
      id="participant"
      title={t("detail.sections.participant")}
    >
      <RowList>
        <ParticipantDetails
          application={application}
          hasIconEdit
        />
        <LinkRow
          title={t("history.title")}
          description={
            history.isSuccess ? t("history.count", { count: history.data.total }) : undefined
          }
          link={{
            to: ROUTES.organizer.applicationHistory,
            params: { eventId: application.eventId, applicationId: application.id },
            search: returnSearch,
          }}
        />
        {healthAccess ? (
          <LinkRow
            title={t("healthAccess.title")}
            description={
              // A refused refetch keeps the earlier data; the count must go with the access.
              healthAccess.isSuccess
                ? t("healthAccess.count", { count: healthAccess.data.total })
                : undefined
            }
            link={{
              to: ROUTES.organizer.applicationHealthAccess,
              params: { eventId: application.eventId, applicationId: application.id },
              search: returnSearch,
            }}
          />
        ) : null}
      </RowList>
    </PageSection>
  )
}
