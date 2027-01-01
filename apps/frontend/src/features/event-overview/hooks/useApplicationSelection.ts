import { useState } from "react"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { selectApplications } from "@/features/event-overview/lib/application-selection"

export type BulkAction = {
  action: "EVALUATE" | "REJECT"
  termId: string
  applications: ListedApplication[]
}

export type ApplicationSelection = ReturnType<typeof useApplicationSelection>

/** The applications picked for a bulk decision in one term and the decision that is open. */
export function useApplicationSelection(
  applications: ListedApplication[] | undefined,
  term: TermOccupancy | undefined,
) {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [opened, setOpened] = useState<BulkAction | null>(null)
  const shown = applications ?? []
  const { selected, isAllSelected } = selectApplications(shown, selectedIds, term !== undefined)
  return {
    term,
    selectedIds,
    select: setSelectedIds,
    clear: () => setSelectedIds(new Set()),
    selected,
    isAllSelected,
    toggleAll: (isChecked: boolean) =>
      setSelectedIds(isChecked ? new Set(shown.map((row) => row.id)) : new Set()),
    /** The open decision; it is hidden when the filter leaves its term. */
    decision: opened?.termId === term?.id ? opened : null,
    decide: (action: BulkAction["action"]) => {
      if (term) setOpened({ action, termId: term.id, applications: selected })
    },
    closeDecision: () => setOpened(null),
  }
}
