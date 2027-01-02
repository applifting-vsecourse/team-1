import { useQuery } from "@tanstack/react-query"
import { createFileRoute, Navigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"

import { applicationOwnerQueryOptions } from "@/features/event-overview/api/payments"
import { HealthAccessLog } from "@/features/event-overview/components/HealthAccessLog"
import { HealthAccessSubtitle } from "@/features/event-overview/components/HealthAccessSubtitle"
import { applicationDetailSearch } from "@/features/event-overview/lib/application-detail-search"

// Under the event like the health restriction, so the event header stays and Applications stays active.
export const Route = createFileRoute(
  "/organizer/_app/events/$eventId/applications_/$applicationId_/health-access",
)({
  validateSearch: applicationDetailSearch,
  component: HealthAccessPage,
})

// Figma (Design system v2): Přístupy ke zdravotním údajům · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28460-65850 (360 px: node-id=28460-66522)
function HealthAccessPage() {
  const { t } = useTranslation("eventOverview")
  const { eventId, applicationId } = Route.useParams()
  const returnSearch = Route.useSearch()
  // The application tells which event it belongs to; no record is shown before that is checked.
  // A refused refetch keeps the earlier data, so only a success counts.
  const application = useQuery(applicationOwnerQueryOptions(applicationId))
  const ownEventId = application.isSuccess ? application.data.eventId : undefined

  if (ownEventId && ownEventId !== eventId) {
    // The way back to a list came with the other event, so it is left out.
    return (
      <Navigate
        to={ROUTES.organizer.applicationHealthAccess}
        params={{ eventId: ownEventId, applicationId }}
        replace
      />
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <Seo title={t("healthAccess.title")} />
      {/* Only once the event is checked: the address may name another one. */}
      {ownEventId ? (
        <BackLink
          to={ROUTES.organizer.application}
          params={{ eventId, applicationId }}
          search={returnSearch}
        >
          {t("healthAccess.back")}
        </BackLink>
      ) : null}
      {application.isSuccess ? (
        <HealthAccessLog
          key={applicationId}
          applicationId={applicationId}
          subtitle={<HealthAccessSubtitle application={application.data} />}
        />
      ) : (
        <>
          <SectionHeader title={t("healthAccess.title")} />
          {application.isPending ? (
            <LoadingState />
          ) : (
            <ErrorState
              title={t("healthAccess.errorTitle")}
              error={application.error}
              onRetry={() => void application.refetch()}
            />
          )}
        </>
      )}
    </div>
  )
}
