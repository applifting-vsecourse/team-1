import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { TransportList } from "@/features/transport/components/TransportList/TransportList"

export const Route = createFileRoute("/organizer/_app/events/$eventId/transport")({
  validateSearch: z.object({ term: z.string().optional() }),
  component: TransportPage,
})

function TransportPage() {
  const { eventId } = Route.useParams()
  const { term } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <TransportList
      eventId={eventId}
      termId={term}
      onTermChange={(next) => {
        void navigate({ search: { term: next }, replace: true, resetScroll: false })
      }}
    />
  )
}
