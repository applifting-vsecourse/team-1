import { createFileRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

import { EventResultPage } from "@/features/economics/components/EventResultPage"

export const Route = createFileRoute("/organizer/_app/events/$eventId/economics/")({
  component: EventEconomicsPage,
})

function EventEconomicsPage() {
  const { eventId } = Route.useParams()
  const navigate = Route.useNavigate()

  return (
    <EventResultPage
      eventId={eventId}
      onShowIncome={() => void navigate({ to: ROUTES.organizer.eventIncomes, params: { eventId } })}
      onShowCosts={() => void navigate({ to: ROUTES.organizer.eventCosts, params: { eventId } })}
      onShowScenarios={() =>
        void navigate({ to: ROUTES.organizer.eventScenarios, params: { eventId } })
      }
    />
  )
}
