import { createFileRoute } from "@tanstack/react-router"

import { applicationDetailSearch } from "@/features/event-overview/lib/application-detail-search"

import { ApplicationDetailPage } from "./-ApplicationDetailPage"

// Under the event (not nested in its applications list), so the page gets the event header
// and the Applications tab stays active.
export const Route = createFileRoute(
  "/organizer/_app/events/$eventId/applications_/$applicationId",
)({
  validateSearch: applicationDetailSearch,
  component: PaymentPage,
})

function PaymentPage() {
  const { eventId, applicationId } = Route.useParams()
  const { from } = Route.useSearch()
  return (
    <ApplicationDetailPage
      eventId={eventId}
      applicationId={applicationId}
      isFromPayments={from === "payments"}
    />
  )
}
