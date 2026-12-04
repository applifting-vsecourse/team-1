import { createFileRoute } from "@tanstack/react-router"

import { EmailDeliveryIssuesPage } from "@/features/event-overview/components/EmailDeliveryIssuesPage"

export const Route = createFileRoute("/organizer/_app/events/$eventId/email-delivery-issues")({
  component: EventEmailDeliveryIssuesRoute,
})

function EventEmailDeliveryIssuesRoute() {
  const { eventId } = Route.useParams()
  return <EmailDeliveryIssuesPage eventId={eventId} />
}
