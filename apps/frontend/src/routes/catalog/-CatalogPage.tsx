import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import Empty from "@/assets/illustrations/empty.svg?react"
import Loading from "@/assets/illustrations/loading.svg?react"
import { BackLink } from "@/components/molecules/BackLink"
import { EmptyState } from "@/components/molecules/EmptyState"
import { Pagination } from "@/components/molecules/Pagination"
import { Button } from "@/components/ui/button"
import { usePagination } from "@/hooks/usePagination"
import { cn } from "@/lib/utils"

import { catalogQueryOptions } from "@/features/catalog/api/catalog"
import { CatalogSkeleton } from "@/features/catalog/components/CatalogSkeleton"
import { OrganizationSection } from "@/features/catalog/components/OrganizationSection"
import { OrganizationSelect } from "@/features/catalog/components/OrganizationSelect"
import {
  eventCountsByOrganization,
  eventsOf,
  groupByOrganization,
  knownOrganizationId,
} from "@/features/catalog/lib/catalog"

const ALL = "all"
const CONTENT = "mx-auto w-full max-w-299 px-4 md:px-12"

type CatalogPageProps = {
  /** The chosen organization; without one, all events are listed. */
  organizationId?: string
  onOrganizationChange: (organizationId: string | undefined) => void
}

// Figma (Design system v2): Katalog · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-12072 (mobile 22640-12173)
// Organization 19404-4476 / 19404-4536, loading 19404-4933, empty 27422-16549, error 27422-16611.
// Organization and event are a step-by-step choice on one page: the select narrows the cards
// (Figma draws a search field instead; the select stays until search is built).
export function CatalogPage({ organizationId, onOrganizationChange }: CatalogPageProps) {
  const { t } = useTranslation("catalog")
  const { data, isPending, isError, refetch } = useQuery(catalogQueryOptions())

  const organization = data ? knownOrganizationId(data, organizationId) : undefined
  const events = data ? eventsOf(data, organization) : []
  const selectedOrganization = data?.organizations.find((org) => org.id === organization)
  const isEmpty = data?.events.length === 0
  const { pageItems, ...pagination } = usePagination(events, organization ?? ALL, 18)

  const totals = eventCountsByOrganization(events)
  const groups = groupByOrganization(data?.organizations ?? [], pageItems)

  return (
    <div className={cn(CONTENT, "flex flex-col gap-6 pt-6 pb-12 md:pt-8")}>
      <header className="flex flex-col items-start gap-3">
        {selectedOrganization ? (
          <BackLink to={ROUTES.catalog}>{t("event.back")}</BackLink>
        ) : (
          <BackLink to={ROUTES.home}>{t("list.back")}</BackLink>
        )}
        <h1 className="text-2xl font-bold tracking-tight wrap-anywhere md:text-3xl/10">
          {selectedOrganization?.name ?? t("list.title")}
        </h1>
      </header>

      {isPending ? <CatalogSkeleton /> : null}

      {isError ? (
        <EmptyState
          role="alert"
          className="mx-auto w-full max-w-102"
          title={t("list.errorTitle")}
          illustration={<Loading className="w-60" />}
          action={
            <Button
              size="lg"
              className="w-full"
              onClick={() => void refetch()}
            >
              {t("list.retry")}
            </Button>
          }
        />
      ) : null}

      {isEmpty ? (
        <EmptyState
          title={t("list.emptyTitle")}
          message={t("list.emptyDescription")}
          illustration={<Empty className="w-60" />}
          className="mx-auto w-full max-w-102"
        />
      ) : null}

      {data && !isEmpty ? (
        <>
          <OrganizationSelect
            organizations={data.organizations}
            organizationId={organization}
            onChange={onOrganizationChange}
          />
          {groups.map((org) => (
            <OrganizationSection
              key={org.id}
              organization={org}
              eventCount={totals.get(org.id) ?? 0}
              isHeadingHidden={Boolean(selectedOrganization)}
            />
          ))}
          <Pagination
            {...pagination}
            onPageChange={pagination.setPage}
          />
        </>
      ) : null}
    </div>
  )
}
