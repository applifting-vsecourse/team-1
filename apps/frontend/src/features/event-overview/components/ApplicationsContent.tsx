import { ApplicationDecisionDialog } from "@/features/event-overview/components/ApplicationDecisionDialog/ApplicationDecisionDialog"
import { ApplicationsList } from "@/features/event-overview/components/ApplicationsList/ApplicationsList"
import { AutomaticCapacity } from "@/features/event-overview/components/AutomaticCapacity"
import { BulkDecisionDialogs } from "@/features/event-overview/components/BulkDecisionDialogs"
import { SubstituteHistory } from "@/features/event-overview/components/SubstituteHistory"
import { SubstitutesPanel } from "@/features/event-overview/components/SubstitutesPanel/SubstitutesPanel"
import type { useApplicationDecisions } from "@/features/event-overview/hooks/useApplicationDecisions"
import type { useApplicationsData } from "@/features/event-overview/hooks/useApplicationsData"
import type { useApplicationSelection } from "@/features/event-overview/hooks/useApplicationSelection"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"
import type { SubstituteTaken } from "@/features/event-overview/lib/substitutes"

type ApplicationsContentProps = {
  eventId: string
  isAutomatic: boolean
  filters: ApplicationsSearch
  data: ReturnType<typeof useApplicationsData>
  selection: ReturnType<typeof useApplicationSelection>
  decisions: ReturnType<typeof useApplicationDecisions>
  onFiltersChange: (filters: ApplicationsSearch, options?: { isPush?: boolean }) => void
  onTaken: (taken: SubstituteTaken) => void
}

/** The list with the capacity or the substitutes of its term, and the dialogs of the decisions. */
export function ApplicationsContent({
  eventId,
  isAutomatic,
  filters,
  data,
  selection,
  decisions,
  onFiltersChange,
  onTaken,
}: ApplicationsContentProps) {
  const { automaticTerm, substituteTerm } = data.view
  return (
    <>
      {automaticTerm ? <AutomaticCapacity term={automaticTerm} /> : null}
      {substituteTerm && (
        <SubstitutesPanel
          hasWaitlistedParticipants={(data.query.data?.length ?? 0) > 0}
          eventId={eventId}
          term={substituteTerm}
          onTaken={onTaken}
          onConfirmed={decisions.stayAfterConfirm}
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
        onDecide={(application, status) => decisions.setRowDecision({ application, status })}
        onConfirmed={decisions.stayAfterConfirm}
        onTaken={onTaken}
      />
      {decisions.rowDecision && (
        <ApplicationDecisionDialog
          {...decisions.rowDecision}
          eventId={eventId}
          hasPayments={data.hasPayments}
          onClose={() => decisions.setRowDecision(null)}
        />
      )}
      {selection.decision && (
        <BulkDecisionDialogs
          eventId={eventId}
          decision={selection.decision}
          onClose={selection.closeDecision}
          onDone={decisions.leaveBulk}
        />
      )}
    </>
  )
}
