import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

import { CostsPage } from "@/features/economics/components/CostsPage"
import { eventQueryOptions } from "@/features/events/api/events"

export const Route = createFileRoute("/organizer/_app/events/$eventId/economics/costs")({
  component: EventCostsPage,
})

function EventCostsPage() {
  const { eventId } = Route.useParams()
  const navigate = Route.useNavigate()
  // The categories dialog names the organization they belong to; features don't import each other.
  const event = useQuery(eventQueryOptions(eventId))
  return (
    <CostsPage
      key={eventId}
      eventId={eventId}
      organizationName={event.data?.organizationName}
      onShowResult={() =>
        void navigate({ to: ROUTES.organizer.eventEconomics, params: { eventId } })
      }
      onShowScenarios={() =>
        void navigate({ to: ROUTES.organizer.eventScenarios, params: { eventId } })
      }
    />
  )
}
