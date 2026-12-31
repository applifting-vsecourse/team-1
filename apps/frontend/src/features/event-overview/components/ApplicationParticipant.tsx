import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { LinkRow } from "@/components/molecules/LinkRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import type { HistoryEntry } from "@/features/event-overview/api/applicationHistory"
import type { HealthAccessPage } from "@/features/event-overview/api/healthAccessLog"
import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { ApplicationHistory } from "@/features/event-overview/components/ApplicationHistory"
import { ParticipantDetails } from "@/features/event-overview/components/ParticipantDetails"

/** Who the participant is and who applied, then the history of changes and the way to who accessed the health data. */
// Figma (Design system v2): Detail přihlášky · Údaje účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
export function ApplicationParticipant({
  application,
  history,
  healthAccess,
  ...returnSearch
}: ApplicationReturnSearch & {
  application: PaymentApplication
  history: UseQueryResult<HistoryEntry[]>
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
        <ParticipantDetails application={application} />
        <ApplicationHistory query={history} />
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
