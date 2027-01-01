import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import type { useApplicationSelection } from "@/features/event-overview/hooks/useApplicationSelection"
import type { ApplicationDecisionDialogProps } from "@/features/event-overview/lib/application-decision"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/** The decision open for one application and what follows a bulk or a substitute confirmation. */
export function useApplicationDecisions({
  eventId,
  filters,
  selection,
  onFiltersChange,
}: {
  eventId: string
  /** Without the page: the list is left for its first page. */
  filters: ApplicationsSearch
  selection: ReturnType<typeof useApplicationSelection>
  onFiltersChange: (filters: ApplicationsSearch) => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  // A refresh can remove the application from the filtered list while its decision is open.
  const [rowDecision, setRowDecision] = useState<Pick<
    ApplicationDecisionDialogProps,
    "application" | "status"
  > | null>(null)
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

  return { rowDecision, setRowDecision, leaveBulk, stayAfterConfirm }
}
