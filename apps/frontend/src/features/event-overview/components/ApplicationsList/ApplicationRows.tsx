import { useTranslation } from "react-i18next"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermStatus } from "@/features/event-overview/api/termStatus"
import { ApplicationListRow } from "@/features/event-overview/components/ApplicationListRow/ApplicationListRow"
import { ApplicationSelectRow } from "@/features/event-overview/components/ApplicationSelectRow"
import type { ApplicationSelection } from "@/features/event-overview/hooks/useApplicationSelection"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

export function ApplicationRows({
  applications,
  eventId,
  filters,
  isAutomatic,
  hasPayments,
  selection,
  isCurrent,
  onDecide,
}: {
  applications: ListedApplication[]
  eventId: string
  filters: ApplicationsSearch
  isAutomatic: boolean
  hasPayments: boolean
  selection: ApplicationSelection
  /** The rows belong to the filters, not to the previous ones shown while the new ones load. */
  isCurrent: boolean
  onDecide: (application: ListedApplication, status: TermStatus) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <ul
      aria-label={t("applications.title")}
      className="list-none divide-y rounded-xl border border-border-strong bg-card"
    >
      {applications.map((application) => (
        <ApplicationListRow
          key={application.id}
          application={application}
          eventId={eventId}
          filters={filters}
          isAutomatic={isAutomatic}
          hasPayments={hasPayments}
          selection={
            selection.term && (
              <ApplicationSelectRow
                row={application}
                selectedIds={selection.selectedIds}
                onChange={selection.select}
              />
            )
          }
          isSelected={selection.selectedIds.has(application.id)}
          hasCurrentApplications={isCurrent}
          onDecide={(status) => onDecide(application, status)}
        />
      ))}
    </ul>
  )
}
