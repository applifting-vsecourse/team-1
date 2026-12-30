import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Seo } from "@/components/atoms/Seo"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"
import { HTTPError } from "@/lib/api-client"
import { formatDate } from "@/lib/date"

import { organizationQueryOptions } from "@/features/admin-organizations/api/adminOrganizations"
import { OrganizationBillingCard } from "@/features/admin-organizations/components/OrganizationBillingCard"
import { OrganizationEventList } from "@/features/admin-organizations/components/OrganizationEventList"
import { OrganizationsError } from "@/features/admin-organizations/components/OrganizationsError"
import { OrganizationsHeader } from "@/features/admin-organizations/components/OrganizationsHeader"
import { OrganizationSummary } from "@/features/admin-organizations/components/OrganizationSummary"

export const Route = createFileRoute("/admin/_app/organizations/$organizationId")({
  component: OrganizationDetail,
})

// Figma (Design system v2): Detail organizace · akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-71981 (360 px: 28404-72291)
// Figma (Design system v2): Detail organizace · bez akcí · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-72446 (360 px: 28404-72684)
function OrganizationDetail() {
  const { organizationId } = Route.useParams()
  const { t } = useTranslation("adminOrganizations")
  const { data, error, isPending, isFetching, refetch } = useQuery(
    organizationQueryOptions(organizationId),
  )
  const title = data?.name ?? t("title")
  const description = data
    ? `${t("createdOn", { date: formatDate(data.createdAt) })} · ${t("organizerCount", { count: data.organizerCount })}`
    : undefined

  return (
    <>
      <Seo title={title} />
      <OrganizationsHeader
        title={title}
        description={description}
      >
        <BackLink to={ROUTES.admin.organizations}>{t("back")}</BackLink>
      </OrganizationsHeader>
      {isPending ? (
        <LoadingState />
      ) : !data ? (
        error instanceof HTTPError && error.response.status === 404 ? (
          <Card className="px-6 py-12 text-center font-semibold">
            {t("NOT_FOUND", { ns: "errors" })}
          </Card>
        ) : (
          <OrganizationsError
            isRetrying={isFetching}
            onRetry={() => void refetch()}
          />
        )
      ) : data.eventCount === 0 ? (
        <Card className="px-6 py-12 text-center font-semibold">{t("emptyEvents")}</Card>
      ) : (
        <>
          <OrganizationSummary organization={data} />
          <OrganizationBillingCard
            details={data.billingDetails}
            isMissing={data.missingBilling.length > 0}
          />
          <OrganizationEventList events={data.events} />
        </>
      )}
    </>
  )
}
