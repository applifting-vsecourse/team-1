import { createFileRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

import { NoOrganization } from "@/features/auth/components/NoOrganization"
import { requireAccount } from "@/features/auth/lib/require-account"

export const Route = createFileRoute("/organizer/no-organization")({
  beforeLoad: async ({ context, location }) => {
    await requireAccount({
      queryClient: context.queryClient,
      location,
      loginRoute: ROUTES.organizer.login,
      accountType: "ORGANIZER",
    })
  },
  component: NoOrganization,
})
