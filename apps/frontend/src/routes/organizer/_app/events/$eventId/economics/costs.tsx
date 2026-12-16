import { createFileRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

import { CostsPage } from "@/features/economics/components/CostsPage"

export const Route = createFileRoute("/organizer/_app/events/$eventId/economics/costs")({
  component: EventCostsPage,
})

function EventCostsPage() {
  const { eventId } = Route.useParams()
  const navigate = Route.useNavigate()
  return (
    <CostsPage
      key={eventId}
      eventId={eventId}
      onShowIncome={() => void navigate({ to: ROUTES.organizer.eventIncomes, params: { eventId } })}
      onShowResult={() =>
        void navigate({ to: ROUTES.organizer.eventEconomics, params: { eventId } })
      }
      onShowScenarios={() =>
        void navigate({ to: ROUTES.organizer.eventScenarios, params: { eventId } })
      }
    />
  )
}
