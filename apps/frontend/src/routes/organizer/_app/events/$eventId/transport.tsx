import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { TransportList } from "@/features/transport/components/TransportList"

export const Route = createFileRoute("/organizer/_app/events/$eventId/transport")({
  validateSearch: z.object({ term: z.string().optional() }),
  component: TransportPage,
})

function TransportPage() {
  const { eventId } = Route.useParams()
  const { term } = Route.useSearch()
  return (
    <TransportList
      eventId={eventId}
      initialTermId={term}
    />
  )
}
