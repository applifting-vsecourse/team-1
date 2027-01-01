import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import {
  myOnboardingOrganizationsQueryOptions,
  organizationProfileQueryOptions,
  type OrganizationProfile,
} from "@/features/auth/api/organizationOnboarding"
import { CreateOrganizationForm } from "@/features/auth/components/OrganizationOnboarding/CreateOrganizationForm"
import { OrganizationProfileForm } from "@/features/auth/components/OrganizationOnboarding/OrganizationProfileForm"
import { OrganizationReady } from "@/features/auth/components/OrganizationOnboarding/OrganizationReady"
import { RegistrationLayout } from "@/features/auth/components/RegistrationLayout/RegistrationLayout"

// Figma (Design system v2): Registrace organizátora / Organizace · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27462-8916 (mobile 27462-8985)
// Figma (Design system v2): Registrace organizátora / Profil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27462-9055 (mobile 27462-9133)
export function OrganizationOnboarding() {
  const { t } = useTranslation("auth")
  const memberships = useQuery(myOnboardingOrganizationsQueryOptions())
  const [created, setCreated] = useState<OrganizationProfile | null>(null)
  const organizationId = created?.id ?? memberships.data?.[0]?.id
  const profileQuery = useQuery({
    ...organizationProfileQueryOptions(organizationId ?? ""),
    enabled: Boolean(organizationId) && !created,
  })
  const profile = created ?? profileQuery.data

  if (memberships.isPending || (organizationId && profileQuery.isPending && !created)) {
    return (
      <RegistrationLayout
        isSignedIn
        step={null}
      >
        <h1
          role="status"
          className="text-center text-2xl font-bold"
        >
          {t("registration.loading")}
        </h1>
      </RegistrationLayout>
    )
  }
  if (memberships.error || profileQuery.error) {
    return (
      <RegistrationLayout
        isSignedIn
        step={null}
      >
        <h1 className="text-center text-2xl font-bold">{t("registration.loadFailed")}</h1>
        <Button
          size="lg"
          onClick={() => {
            void memberships.refetch()
            if (organizationId) void profileQuery.refetch()
          }}
        >
          {t("registration.retry")}
        </Button>
      </RegistrationLayout>
    )
  }
  if (!profile) return <CreateOrganizationForm onCreated={setCreated} />
  if (!profile.contactEmail || !profile.bankAccount) {
    return (
      <OrganizationProfileForm
        key={profile.id}
        profile={profile}
        onSaved={setCreated}
      />
    )
  }
  return <OrganizationReady />
}
