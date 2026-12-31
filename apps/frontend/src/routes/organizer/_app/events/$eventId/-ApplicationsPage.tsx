import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { PrintChecklist } from "@/components/molecules/PrintChecklist"
import { useConnectionFeedback } from "@/hooks/useConnectionFeedback"
import { notify } from "@/lib/notify"

import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { ApplicationDecisionDialog } from "@/features/event-overview/components/ApplicationDecisionDialog/ApplicationDecisionDialog"
import { ApplicationsHeader } from "@/features/event-overview/components/ApplicationsHeader"
import { ApplicationsList } from "@/features/event-overview/components/ApplicationsList/ApplicationsList"
import { AutomaticCapacity } from "@/features/event-overview/components/AutomaticCapacity"
import { BulkDecisionDialogs } from "@/features/event-overview/components/BulkDecisionDialogs"
import { ChangeRequestsPanel } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestsPanel"
import { SubstituteHistory } from "@/features/event-overview/components/SubstituteHistory"
import { SubstitutesPanel } from "@/features/event-overview/components/SubstitutesPanel/SubstitutesPanel"
import { SubstituteTaken } from "@/features/event-overview/components/SubstituteTaken"
import { UnfinishedEvent } from "@/features/event-overview/components/UnfinishedEvent"
import { useApplicationPrint } from "@/features/event-overview/hooks/useApplicationPrint"
import { useApplicationsData } from "@/features/event-overview/hooks/useApplicationsData"
import { useApplicationSelection } from "@/features/event-overview/hooks/useApplicationSelection"
import type { ApplicationDecisionDialogProps } from "@/features/event-overview/lib/application-decision"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"
import type { SubstituteTaken as SubstituteTakenData } from "@/features/event-overview/lib/substitutes"

// Figma (Design system v2): Applications export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-249309 (360 px: 27789-249557)
// Figma v2: Přihlášky · Seznam přihlášek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-16217 (360 px: 28045-16614)
// Figma v2: US-30 Pořadník · Dámská skupina · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=19316-26503 (mobile 19316-26798)
// Figma v2: US-103 view chips + queue (ApplicationViews, ApplicationQueue) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15765-4897 (mobile 15765-5018)
// Figma (Design system v2): #55 Přihlášky · Vytisknout seznam termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-250131 (360 px: 27789-250379)
export function ApplicationsPage({
  eventId,
  eventName,
  isAutomatic = false,
  filters: search,
  onFiltersChange,
}: {
  eventId: string
  eventName?: string
  isAutomatic?: boolean
  filters: ApplicationsSearch
  /** `isPush`: a new history entry (turning the page); filters replace the current one. */
  onFiltersChange: (filters: ApplicationsSearch, options?: { isPush?: boolean }) => void
}) {
  // The page is in the URL (1-based, absent for the first), apart from the filters: changing a
  // filter builds the next search from `filters`, so it drops the page and returns to the first.
  const { page: urlPage, ...filters } = search
  useConnectionFeedback()
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const data = useApplicationsData({ eventId, isAutomatic, filters, urlPage, onFiltersChange })
  const { query, occupancy, terms, view, hasPayments, spreadsheet } = data
  const print = useApplicationPrint({ eventId, eventName, occupancy, filteredTermId: filters.term })
  const { isQueue, isWaitlist, automaticTerm, substituteTerm } = view
  const selection = useApplicationSelection(query.data, view.bulkTerm)
  // A refresh can remove the application from the filtered list while its decision is open.
  const [rowDecision, setRowDecision] = useState<Pick<
    ApplicationDecisionDialogProps,
    "application" | "status"
  > | null>(null)
  const [taken, setTaken] = useState<SubstituteTakenData | null>(null)
  const leaveBulk = (title: string, description?: string) => {
    selection.closeDecision()
    selection.clear()
    notify.success(title, description)
    void client.invalidateQueries({ queryKey: overviewKeys.all() })
    // Back to the list of all applications, where the new statuses show.
    const next = { ...filters }
    delete next.status
    onFiltersChange(next)
  }
  const stayAfterConfirm = () => {
    void client.invalidateQueries({ queryKey: occupancyQueryOptions(eventId).queryKey })
    notify.success(t("substitutes.confirmed"))
  }
  // Without a term or a room the event takes no applications yet; say what is missing instead.
  const isUnfinished = occupancy.data !== undefined && terms.every((term) => term.roomCount === 0)
  if (isUnfinished && !view.hasFilters && query.data?.length === 0) {
    return (
      <>
        <Seo title={t("applications.title")} />
        <PrintChecklist checklist={print.checklist} />
        <UnfinishedEvent
          eventId={eventId}
          hasTerms={terms.length > 0}
          hasRooms={terms.some((term) => term.roomCount > 0)}
        />
      </>
    )
  }
  const isRequests = filters.view === "CHANGE_REQUESTS"
  const isBedTaken = taken !== null && isWaitlist
  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("applications.title")} />
      <ApplicationsHeader
        eventId={eventId}
        heading={t(
          automaticTerm
            ? "automaticCapacity.heading"
            : isWaitlist
              ? "applications.waitlistTitle"
              : "applications.title",
        )}
        filters={filters}
        onViewChange={(next) => {
          selection.clear()
          setTaken(null)
          onFiltersChange(next)
        }}
        actions={
          isRequests || isBedTaken
            ? undefined
            : { spreadsheet, print, canPrint: !isQueue && !isWaitlist }
        }
      />
      <PrintChecklist checklist={print.checklist} />
      {isRequests ? (
        <ChangeRequestsPanel eventId={eventId} />
      ) : isBedTaken ? (
        <SubstituteTaken
          {...taken}
          onRefresh={() => {
            void occupancy.refetch()
            setTaken(null)
          }}
        />
      ) : (
        <>
          {automaticTerm ? <AutomaticCapacity term={automaticTerm} /> : null}
          {substituteTerm && (
            <SubstitutesPanel
              hasWaitlistedParticipants={(query.data?.length ?? 0) > 0}
              eventId={eventId}
              term={substituteTerm}
              onTaken={setTaken}
              onConfirmed={stayAfterConfirm}
            />
          )}
          {substituteTerm && (
            <SubstituteHistory
              eventId={eventId}
              term={substituteTerm}
            />
          )}
          <ApplicationsList
            eventId={eventId}
            isAutomatic={isAutomatic}
            filters={filters}
            data={data}
            selection={selection}
            onFiltersChange={onFiltersChange}
            onDecide={(application, status) => setRowDecision({ application, status })}
            onConfirmed={stayAfterConfirm}
            onTaken={setTaken}
          />
          {rowDecision && (
            <ApplicationDecisionDialog
              {...rowDecision}
              eventId={eventId}
              hasPayments={hasPayments}
              onClose={() => setRowDecision(null)}
            />
          )}
          {selection.decision && (
            <BulkDecisionDialogs
              eventId={eventId}
              decision={selection.decision}
              onClose={selection.closeDecision}
              onDone={leaveBulk}
            />
          )}
        </>
      )}
    </div>
  )
}
