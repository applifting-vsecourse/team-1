import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

/**
 * The terms the organizer can pick: any unselected one to swap an active term, the cancelled term
 * itself to restore it, a new one to add. No candidate means the action is not offered; so it is
 * when the options, loaded apart from the terms, do not have the swapped term as selected.
 */
export const termChangeCandidates = <
  Option extends { id: string; selected: boolean; canAdd: boolean },
>(
  options: Option[] | undefined,
  term: TermStatusDetail | null,
  existingTermIds: string[] = [],
): Option[] => {
  const available = options?.filter((row) => !row.selected) ?? []
  if (term && term.status !== "CANCELLED") {
    const isSourceSelected = options?.some((row) => row.selected && row.id === term.termId)
    return isSourceSelected ? available : []
  }
  return available.filter(
    (row) => row.canAdd && (term ? row.id === term.termId : !existingTermIds.includes(row.id)),
  )
}
