import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

import { ApplicationHistoryLog } from "@/features/event-overview/components/ApplicationHistoryLog"
import { HealthAccessSubtitle } from "@/features/event-overview/components/HealthAccessSubtitle"
import { applicationDetailSearch } from "@/features/event-overview/lib/application-detail-search"

import { ApplicationRecordsPage } from "./-ApplicationRecordsPage"

// Under the event like the health restriction, so the event header stays and Applications stays active.
export const Route = createFileRoute(
  "/organizer/_app/events/$eventId/applications_/$applicationId_/history",
)({
  validateSearch: applicationDetailSearch,
  component: ApplicationHistoryPage,
})

// Figma (Design system v2): Historie změn · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-81132 (360 px: node-id=28474-82300)
function ApplicationHistoryPage() {
  const { t } = useTranslation("eventOverview")
  const { eventId, applicationId } = Route.useParams()
  return (
    <ApplicationRecordsPage
      eventId={eventId}
      applicationId={applicationId}
      returnSearch={Route.useSearch()}
      to={ROUTES.organizer.applicationHistory}
      title={t("history.title")}
      errorTitle={t("history.errorTitle")}
    >
      {(application) => (
        <ApplicationHistoryLog
          key={applicationId}
          applicationId={applicationId}
          subtitle={<HealthAccessSubtitle application={application} />}
        />
      )}
    </ApplicationRecordsPage>
  )
}
