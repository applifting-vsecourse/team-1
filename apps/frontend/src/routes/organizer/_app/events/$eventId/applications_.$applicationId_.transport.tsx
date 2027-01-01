import { createFileRoute } from "@tanstack/react-router"

import { applicationDetailSearch } from "@/features/event-overview/lib/application-detail-search"
import { ApplicationTransport } from "@/features/transport/components/ApplicationTransport/ApplicationTransport"

import { ApplicationDetailPage } from "./-ApplicationDetailPage"

// The organizer chooses the transport of a participant in the same dialog the participant has (D-191).
export const Route = createFileRoute(
  "/organizer/_app/events/$eventId/applications_/$applicationId_/transport",
)({
  validateSearch: applicationDetailSearch,
  component: OrganizerApplicationTransportPage,
})

function OrganizerApplicationTransportPage() {
  const { eventId, applicationId } = Route.useParams()
  const returnSearch = Route.useSearch()
  return (
    <>
      <ApplicationDetailPage
        eventId={eventId}
        applicationId={applicationId}
        {...returnSearch}
      />
      <ApplicationTransport
        applicationId={applicationId}
        eventId={eventId}
        writer="organizer"
        {...returnSearch}
      />
    </>
  )
}
