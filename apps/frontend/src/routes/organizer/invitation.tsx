import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { AcceptInvitation } from "@/features/auth/components/AcceptInvitation/AcceptInvitation"

export const Route = createFileRoute("/organizer/invitation")({
  validateSearch: z.object({ token: z.string().default("") }),
  component: InvitationPage,
})

function InvitationPage() {
  const { token } = Route.useSearch()
  return <AcceptInvitation token={token} />
}
