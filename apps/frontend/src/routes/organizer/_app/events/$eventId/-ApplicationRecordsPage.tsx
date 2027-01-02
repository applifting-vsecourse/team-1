import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Navigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import {
  applicationOwnerQueryOptions,
  type PaymentApplication,
} from "@/features/event-overview/api/payments"

type ApplicationRecordsPageProps = {
  eventId: string
  applicationId: string
  returnSearch: ApplicationReturnSearch
  /** The page's own route, to move to the event the application belongs to. */
  to:
    | typeof ROUTES.organizer.applicationHealthAccess
    | typeof ROUTES.organizer.applicationHistory
    | typeof ROUTES.organizer.applicationPaymentHistory
  title: string
  errorTitle: string
  /**
   * Keeps the page when reading the application again fails: a dialog on it may hold a draft.
   * A refusal still hides it, as the refused read drops what was loaded.
   */
  shouldSurviveFailedRefresh?: boolean
  children: (application: PaymentApplication) => ReactNode
}

/** A page of records of one application: the way back, and no record before the event is checked. */
export function ApplicationRecordsPage({
  eventId,
  applicationId,
  returnSearch,
  to,
  title,
  errorTitle,
  shouldSurviveFailedRefresh = false,
  children,
}: ApplicationRecordsPageProps) {
  const { t } = useTranslation("eventOverview")
  // The application tells which event it belongs to; no record is shown before that is checked.
  const query = useQuery(applicationOwnerQueryOptions(applicationId))
  // A refused refetch keeps the earlier data, so normally only a success counts.
  const application = query.isSuccess || shouldSurviveFailedRefresh ? query.data : undefined

  if (application && application.eventId !== eventId) {
    // The way back to a list came with the other event, so it is left out.
    return (
      <Navigate
        to={to}
        params={{ eventId: application.eventId, applicationId }}
        replace
      />
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <Seo title={title} />
      {/* Only once the event is checked: the address may name another one. */}
      {application ? (
        <BackLink
          to={ROUTES.organizer.application}
          params={{ eventId, applicationId }}
          search={returnSearch}
        >
          {t("healthAccess.back")}
        </BackLink>
      ) : null}
      {application ? (
        children(application)
      ) : (
        <>
          <SectionHeader title={title} />
          {query.error ? (
            <ErrorState
              title={errorTitle}
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <LoadingState />
          )}
        </>
      )}
    </div>
  )
}
