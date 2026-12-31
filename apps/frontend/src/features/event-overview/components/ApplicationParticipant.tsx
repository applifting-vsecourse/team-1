import type { InfiniteData, UseInfiniteQueryResult, UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"

import type { HistoryEntry } from "@/features/event-overview/api/applicationHistory"
import type { HealthAccessPage } from "@/features/event-overview/api/healthAccessLog"
import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { ApplicationHistory } from "@/features/event-overview/components/ApplicationHistory"
import { HealthAccessLog } from "@/features/event-overview/components/HealthAccessLog"
import { ParticipantDetails } from "@/features/event-overview/components/ParticipantDetails"

/** Who the participant is and who applied, then the history of changes and who accessed the health data. */
// Figma (Design system v2): Detail přihlášky · Údaje účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
export function ApplicationParticipant({
  application,
  history,
  healthAccess,
}: {
  application: PaymentApplication
  history: UseQueryResult<HistoryEntry[]>
  /** Only with the documents and logistics module on: the restrictions belong to it. */
  healthAccess?: UseInfiniteQueryResult<InfiniteData<HealthAccessPage>>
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
        <ApplicationHistory query={history} />
        {healthAccess ? (
          <HealthAccessLog
            applicationId={application.id}
            query={healthAccess}
          />
        ) : null}
      </RowList>
    </PageSection>
  )
}
