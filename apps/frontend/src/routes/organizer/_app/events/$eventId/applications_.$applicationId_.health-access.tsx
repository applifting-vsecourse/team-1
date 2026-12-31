import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Seo } from "@/components/atoms/Seo"
import { SectionHeader } from "@/components/molecules/SectionHeader"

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

// Figma (Design system v2): #1432 Přístupy ke zdravotním údajům · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28460-65850 (360 px: node-id=28460-66522)
function HealthAccessPage() {
  const { t } = useTranslation("eventOverview")
  const { eventId, applicationId } = Route.useParams()
  const returnSearch = Route.useSearch()

  return (
    <div className="flex flex-col gap-4">
      <Seo title={t("healthAccess.title")} />
      <BackLink
        to={ROUTES.organizer.application}
        params={{ eventId, applicationId }}
        search={returnSearch}
      >
        {t("healthAccess.back")}
      </BackLink>
      <SectionHeader
        title={t("healthAccess.title")}
        description={<HealthAccessSubtitle applicationId={applicationId} />}
      />
      <HealthAccessLog
        key={applicationId}
        applicationId={applicationId}
      />
    </div>
  )
}
