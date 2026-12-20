import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"

import { myOnboardingOrganizationsQueryOptions } from "@/features/auth/api/organizationOnboarding"
import { useSession } from "@/features/auth/hooks/useSession"
import { Organizers } from "@/features/organizers/components/Organizers"

export const Route = createFileRoute("/organizer/_app/organizers")({
  component: OrganizersPage,
})

function OrganizersPage() {
  const { t } = useTranslation("organizers")
  const { user } = useSession()
  // The layout already loaded it and redirects an account without an organization.
  const [organization] = useSuspenseQuery(myOnboardingOrganizationsQueryOptions()).data

  if (!user || !organization) return null

  return (
    <>
      <Seo title={t("title")} />
      <Organizers
        organizationId={organization.id}
        organizationName={organization.name}
        currentUserId={user.id}
      />
    </>
  )
}
