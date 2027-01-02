import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

import { HealthAccessSubtitle } from "@/features/event-overview/components/HealthAccessSubtitle"
import { PaymentHistoryLog } from "@/features/event-overview/components/PaymentHistoryLog/PaymentHistoryLog"
import { applicationDetailSearch } from "@/features/event-overview/lib/application-detail-search"

import { ApplicationRecordsPage } from "./-ApplicationRecordsPage"

// Under the event like the health restriction, so the event header stays and Applications stays active.
export const Route = createFileRoute(
  "/organizer/_app/events/$eventId/applications_/$applicationId_/payment-history",
)({
  validateSearch: applicationDetailSearch,
  component: PaymentHistoryPage,
})

// Figma (Design system v2): Historie plateb · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-81390 (360 px: node-id=28474-82464)
function PaymentHistoryPage() {
  const { t } = useTranslation("eventOverview")
  const { eventId, applicationId } = Route.useParams()
  return (
    <ApplicationRecordsPage
      eventId={eventId}
      applicationId={applicationId}
      returnSearch={Route.useSearch()}
      to={ROUTES.organizer.applicationPaymentHistory}
      title={t("payment.history")}
      errorTitle={t("payment.errorTitle")}
      shouldSurviveFailedRefresh
    >
      {(application) => (
        <PaymentHistoryLog
          key={applicationId}
          application={application}
          subtitle={<HealthAccessSubtitle application={application} />}
        />
      )}
    </ApplicationRecordsPage>
  )
}
