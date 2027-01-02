import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

import { HealthAccessLog } from "@/features/event-overview/components/HealthAccessLog"
import { HealthAccessSubtitle } from "@/features/event-overview/components/HealthAccessSubtitle"
import { applicationDetailSearch } from "@/features/event-overview/lib/application-detail-search"

import { ApplicationRecordsPage } from "./-ApplicationRecordsPage"

// Under the event like the health restriction, so the event header stays and Applications stays active.
export const Route = createFileRoute(
  "/organizer/_app/events/$eventId/applications_/$applicationId_/health-access",
)({
  validateSearch: applicationDetailSearch,
  component: HealthAccessPage,
})

// Figma (Design system v2): Přístupy ke zdravotním údajům · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28460-65850 (360 px: node-id=28460-66522)
function HealthAccessPage() {
  const { t } = useTranslation("eventOverview")
  const { eventId, applicationId } = Route.useParams()
  return (
    <ApplicationRecordsPage
      eventId={eventId}
      applicationId={applicationId}
      returnSearch={Route.useSearch()}
      to={ROUTES.organizer.applicationHealthAccess}
      title={t("healthAccess.title")}
      errorTitle={t("healthAccess.errorTitle")}
    >
      {(application) => (
        <HealthAccessLog
          key={applicationId}
          applicationId={applicationId}
          subtitle={<HealthAccessSubtitle application={application} />}
        />
      )}
    </ApplicationRecordsPage>
  )
}
