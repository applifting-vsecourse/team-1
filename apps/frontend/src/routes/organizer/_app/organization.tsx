import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, notFound } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { BrandDivider } from "@/components/atoms/BrandDivider"
import { Seo } from "@/components/atoms/Seo"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { myOnboardingOrganizationsQueryOptions } from "@/features/auth/api/organizationOnboarding"
import { BillingDetailsSection } from "@/features/organization-settings/components/BillingDetailsSection"

export const Route = createFileRoute("/organizer/_app/organization")({
  validateSearch: z.object({ organizationId: z.string().optional() }),
  component: OrganizationSettingsPage,
})

// Figma (Design system v2): Nastavení organizace · fakturační údaje nevyplněné · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-52189 (360 px: 28406-52305)
function OrganizationSettingsPage() {
  const { t } = useTranslation("organizationSettings")
  const { organizationId } = Route.useSearch()
  const navigate = Route.useNavigate()
  const organizations = useSuspenseQuery(myOnboardingOrganizationsQueryOptions()).data
  const organization =
    organizationId === undefined
      ? organizations[0]
      : organizations.find((item) => item.id === organizationId)
  if (!organization) throw notFound()

  return (
    <>
      <Seo title={t("title")} />
      <header className="flex flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-3xl/10 font-bold">{t("title")}</h1>
          {organizations.length > 1 ? (
            <Select
              value={organization.id}
              onValueChange={(id) => void navigate({ search: { organizationId: id } })}
            >
              <SelectTrigger
                aria-label={t("organization")}
                className="w-full min-w-0 sm:max-w-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {organizations.map((item) => (
                  <SelectItem
                    key={item.id}
                    value={item.id}
                  >
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm break-words text-muted-foreground">{organization.name}</p>
          )}
        </div>
        <BrandDivider />
      </header>
      <BillingDetailsSection
        key={organization.id}
        organizationId={organization.id}
      />
    </>
  )
}
