import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { PrintChecklist } from "@/components/molecules/PrintChecklist"
import { useConnectionFeedback } from "@/hooks/useConnectionFeedback"

import { ApplicationsContent } from "@/features/event-overview/components/ApplicationsContent"
import { ApplicationsHeader } from "@/features/event-overview/components/ApplicationsHeader"
import { ChangeRequestsPanel } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestsPanel"
import { SubstituteTaken } from "@/features/event-overview/components/SubstituteTaken"
import { UnfinishedEvent } from "@/features/event-overview/components/UnfinishedEvent"
import { useApplicationDecisions } from "@/features/event-overview/hooks/useApplicationDecisions"
import { useApplicationPrint } from "@/features/event-overview/hooks/useApplicationPrint"
import { useApplicationsData } from "@/features/event-overview/hooks/useApplicationsData"
import { useApplicationSelection } from "@/features/event-overview/hooks/useApplicationSelection"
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
  const data = useApplicationsData({ eventId, isAutomatic, filters, urlPage, onFiltersChange })
  const { query, occupancy, terms, view, spreadsheet } = data
  const print = useApplicationPrint({ eventId, eventName, occupancy, filteredTermId: filters.term })
  const { isQueue, isWaitlist, automaticTerm } = view
  const selection = useApplicationSelection(query.data, view.bulkTerm)
  const [taken, setTaken] = useState<SubstituteTakenData | null>(null)
  const decisions = useApplicationDecisions({ eventId, filters, selection, onFiltersChange })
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
        <ApplicationsContent
          eventId={eventId}
          isAutomatic={isAutomatic}
          filters={filters}
          data={data}
          selection={selection}
          decisions={decisions}
          onFiltersChange={onFiltersChange}
          onTaken={setTaken}
        />
      )}
    </div>
  )
}
