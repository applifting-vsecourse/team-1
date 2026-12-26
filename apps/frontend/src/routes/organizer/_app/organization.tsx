import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { BrandDivider } from "@/components/atoms/BrandDivider"
import { Seo } from "@/components/atoms/Seo"

import { myOnboardingOrganizationsQueryOptions } from "@/features/auth/api/organizationOnboarding"
import { BillingDetailsSection } from "@/features/organization-settings/components/BillingDetailsSection"

export const Route = createFileRoute("/organizer/_app/organization")({
  component: OrganizationSettingsPage,
})

// Figma (Design system v2): Nastavení organizace · fakturační údaje nevyplněné · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-52189 (360 px: 28406-52305)
function OrganizationSettingsPage() {
  const { t } = useTranslation("organizationSettings")
  // The layout already loaded it and redirects an account without an organization.
  const [organization] = useSuspenseQuery(myOnboardingOrganizationsQueryOptions()).data
  if (!organization) return null

  return (
    <>
      <Seo title={t("title")} />
      <header className="flex flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-3xl/10 font-bold">{t("title")}</h1>
          <p className="text-sm break-words text-muted-foreground">{organization.name}</p>
        </div>
        <BrandDivider />
      </header>
      <BillingDetailsSection organizationId={organization.id} />
    </>
  )
}
