import { useState } from "react"

import type { EventTerm } from "@/features/events/api/terms"

/** The terms ticked for a change of several at once; a cancelled term is never among them. */
export function useTermSelection(terms: EventTerm[]) {
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const active = terms.filter((term) => !term.cancelledAt)
  const selected = active.filter((term) => selectedIds.includes(term.id)).map((term) => term.id)
  const isSelecting = selected.length > 0
  const isAllSelected = isSelecting && selected.length === active.length
  const selectionState: boolean | "indeterminate" =
    isAllSelected || (isSelecting ? "indeterminate" : false)
  return {
    isEditing,
    startEditing: () => setIsEditing(true),
    finishEditing: () => {
      setSelectedIds([])
      setIsEditing(false)
    },
    canSelect: active.length > 0,
    selected,
    isSelecting,
    selectionState,
    selectAll: (checked: boolean | "indeterminate") =>
      setSelectedIds(checked === true ? active.map((term) => term.id) : []),
    selectTerm: (termId: string, checked: boolean | "indeterminate") =>
      setSelectedIds(
        checked === true ? [...selected, termId] : selected.filter((id) => id !== termId),
      ),
  }
}
