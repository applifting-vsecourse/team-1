import { createFileRoute, redirect } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

import { lostAccessQueryOptions } from "@/features/auth/api/organizationOnboarding"
import { OrganizationOnboarding } from "@/features/auth/components/OrganizationOnboarding/OrganizationOnboarding"
import { requireAccount } from "@/features/auth/lib/require-account"

export const Route = createFileRoute("/organizer/onboarding")({
  beforeLoad: async ({ context, location }) => {
    await requireAccount({
      queryClient: context.queryClient,
      location,
      loginRoute: ROUTES.organizer.login,
      accountType: "ORGANIZER",
    })
    if (await context.queryClient.ensureQueryData(lostAccessQueryOptions())) {
      throw redirect({ to: ROUTES.organizer.noOrganization })
    }
  },
  component: OrganizationOnboarding,
})
