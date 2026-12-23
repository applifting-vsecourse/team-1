import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"

import { applicationDetailSearch } from "@/features/event-overview/lib/application-detail-search"
import { OrganizerHealth } from "@/features/health/components/OrganizerHealth"

// Under the event like the payment detail, so the event header stays and Applications stays active.
export const Route = createFileRoute(
  "/organizer/_app/events/$eventId/applications_/$applicationId_/health",
)({
  validateSearch: applicationDetailSearch,
  component: OrganizerHealthPage,
})

// The health restriction of a participant, for organizers only.
function OrganizerHealthPage() {
  const { t } = useTranslation("health")
  const { eventId, applicationId } = Route.useParams()
  const returnSearch = Route.useSearch()

  return (
    <>
      <Seo title={t("title")} />
      <OrganizerHealth
        key={applicationId}
        eventId={eventId}
        applicationId={applicationId}
        {...returnSearch}
      />
    </>
  )
}
