import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { TransportParticipants } from "@/features/transport/components/TransportParticipants"

export const Route = createFileRoute(
  "/organizer/_app/events/$eventId/transport_/$transportId_/participants",
)({
  validateSearch: z.object({
    q: z.string().optional().catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined),
  }),
  component: TransportParticipantsPage,
})

function TransportParticipantsPage() {
  const { eventId, transportId } = Route.useParams()
  return (
    <TransportParticipants
      eventId={eventId}
      transportId={transportId}
    />
  )
}
