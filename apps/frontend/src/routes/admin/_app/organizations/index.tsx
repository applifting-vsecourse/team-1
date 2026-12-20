import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

import { organizationsQueryOptions } from "@/features/admin-organizations/api/adminOrganizations"
import { OrganizationList } from "@/features/admin-organizations/components/OrganizationList"
import { OrganizationsError } from "@/features/admin-organizations/components/OrganizationsError"
import { OrganizationsHeader } from "@/features/admin-organizations/components/OrganizationsHeader"

export const Route = createFileRoute("/admin/_app/organizations/")({
  component: Organizations,
})

// Figma (Design system v2): Organizace · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-70081 (360 px: 28404-70391)
// Figma (Design system v2): Organizace · chyba načtení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-75546 (360 px: 28404-75775)
// Figma (Design system v2): Organizace · žádná organizace · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-75904 (360 px: 28404-76133)
function Organizations() {
  const { t } = useTranslation("adminOrganizations")
  const { data, isPending, isFetching, refetch } = useQuery(organizationsQueryOptions())

  return (
    <>
      <Seo title={t("title")} />
      <OrganizationsHeader title={t("title")} />
      {isPending ? (
        <LoadingState />
      ) : !data ? (
        <OrganizationsError
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : data.length ? (
        <OrganizationList organizations={data} />
      ) : (
        <Card className="px-6 py-12 text-center font-semibold">{t("emptyOrganizations")}</Card>
      )}
    </>
  )
}
