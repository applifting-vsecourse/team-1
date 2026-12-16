import { createFileRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

import { ScenariosPage } from "@/features/economics/components/ScenariosPage"

export const Route = createFileRoute("/organizer/_app/events/$eventId/economics/scenarios")({
  component: EventScenariosPage,
})

function EventScenariosPage() {
  const { eventId } = Route.useParams()
  const navigate = Route.useNavigate()

  return (
    <ScenariosPage
      eventId={eventId}
      onShowIncome={() => void navigate({ to: ROUTES.organizer.eventIncomes, params: { eventId } })}
      onShowResult={() =>
        void navigate({ to: ROUTES.organizer.eventEconomics, params: { eventId } })
      }
      onShowCosts={() => void navigate({ to: ROUTES.organizer.eventCosts, params: { eventId } })}
    />
  )
}
