import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"
import { CalendarDays, Route, User, Wallet } from "lucide-react"
import { useTranslation } from "react-i18next"

import { AnchorNav } from "@/components/molecules/AnchorNav"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"
import { useEventModules } from "@/lib/event-modules"

import { applicationHistoryQueryOptions } from "@/features/event-overview/api/applicationHistory"
import { healthAccessLogQueryOptions } from "@/features/event-overview/api/healthAccessLog"
import { paymentQueryOptions } from "@/features/event-overview/api/payments"
import { reminderRefetchInterval } from "@/features/event-overview/api/reminderDelivery"
import { termStatusesQueryOptions } from "@/features/event-overview/api/termStatus"
import { ApplicationHeader } from "@/features/event-overview/components/ApplicationHeader"
import { ApplicationParticipant } from "@/features/event-overview/components/ApplicationParticipant"
import { ApplicationSubstituteRecords } from "@/features/event-overview/components/ApplicationSubstituteRecords"
import { ApplicationSummary } from "@/features/event-overview/components/ApplicationSummary"
import { AutoConfirmedNotice } from "@/features/event-overview/components/AutoConfirmedNotice"
import { PaymentDetail } from "@/features/event-overview/components/PaymentDetail/PaymentDetail"
import { TermStatuses } from "@/features/event-overview/components/TermStatuses"
import { organizerMealStateQueryOptions } from "@/features/meals/api/meals"
import { applicationTransportQueryOptions } from "@/features/transport/api/transport"

import { ApplicationLogistics } from "./-ApplicationLogistics"

/**
 * The application as the organizer sees it: one page in four sections (terms, payments,
 * logistics, participant) with links to each. Its own route renders it; so does a route that
 * opens a dialog above it, so the application stays visible behind the dialog.
 */
// Figma (Design system v2): Detail přihlášky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
export function ApplicationDetailPage({
  eventId,
  applicationId,
  ...returnSearch
}: ApplicationReturnSearch & {
  eventId: string
  applicationId: string
}) {
  const { t } = useTranslation(["eventOverview", "participant"])
  const modules = useEventModules(eventId)
  const payment = useQuery({
    ...paymentQueryOptions(applicationId),
    refetchInterval: modules.payments ? reminderRefetchInterval : false,
  })
  const transport = useQuery({
    ...applicationTransportQueryOptions(applicationId, "organizer"),
    enabled: modules.documentsLogistics,
  })
  const meals = useQuery({
    ...organizerMealStateQueryOptions(eventId, applicationId),
    enabled: modules.documentsLogistics,
  })
  const termStatuses = useQuery(termStatusesQueryOptions(applicationId))
  const history = useQuery(applicationHistoryQueryOptions(applicationId))
  const healthAccess = useQuery({
    ...healthAccessLogQueryOptions(applicationId),
    enabled: modules.documentsLogistics,
  })
  // Wait for the first result of each section. Later retries belong to the individual cards.
  const isLoading = [
    payment,
    ...(modules.documentsLogistics ? [meals, transport] : []),
    termStatuses,
    history,
  ].some((query) => query.isPending && !query.isFetched)
  // A link to a section (#payments) arrives before the section is on the page.
  const hash = useLocation({ select: (location) => location.hash })
  useEffect(() => {
    if (!isLoading && hash) document.getElementById(hash)?.scrollIntoView()
  }, [isLoading, hash])
  if (isLoading || payment.isPending) {
    return <LoadingState />
  }
  // Without the application nothing else is shown: the other sections may hold what was read
  // before the access was refused.
  const application = payment.data
  if (!application) {
    return (
      <ErrorState
        title={t("participant:detail.errorTitle")}
        error={payment.error}
        onRetry={() => void payment.refetch()}
      />
    )
  }
  return (
    // Below lg the anchored sections must clear the sticky header and section switcher.
    <div className="flex flex-col gap-8 max-lg:[&_section[id]]:scroll-mt-32">
      <ApplicationHeader
        query={payment}
        {...returnSearch}
      />
      {termStatuses.data ? (
        <ApplicationSummary
          terms={termStatuses.data}
          application={application}
        />
      ) : null}
      <AutoConfirmedNotice
        applicationId={applicationId}
        firstName={application.firstName}
        gender={application.gender}
        terms={termStatuses.data}
      />
      <AnchorNav
        title={t("detail.anchors")}
        shouldStackOnMobile
        links={[
          { id: "terms", label: t("detail.sections.terms"), icon: CalendarDays },
          ...(modules.payments
            ? [{ id: "payments", label: t("detail.sections.payments"), icon: Wallet }]
            : []),
          { id: "logistics", label: t("detail.sections.logistics"), icon: Route },
          { id: "participant", label: t("detail.sections.participant"), icon: User },
        ]}
      />
      <TermStatuses
        applicationId={applicationId}
        query={termStatuses}
        application={application}
      />
      {modules.payments ? (
        <PaymentDetail
          query={payment}
          {...returnSearch}
        />
      ) : null}
      <ApplicationLogistics
        eventId={eventId}
        applicationId={applicationId}
        meals={meals}
        isMealsOrigin={hash === "meals"}
        terms={termStatuses.data}
        transport={transport}
        modules={modules}
        {...returnSearch}
      />
      <ApplicationParticipant
        application={application}
        history={history}
        healthAccess={modules.documentsLogistics ? healthAccess : undefined}
        {...returnSearch}
      />
      <ApplicationSubstituteRecords
        applicationId={applicationId}
        terms={termStatuses.data}
      />
    </div>
  )
}
