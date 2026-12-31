import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

/**
 * The terms the organizer can pick: any unselected one to swap an active term, the cancelled term
 * itself to restore it, a new one to add. No candidate means the action is not offered.
 */
export const termChangeCandidates = <
  Option extends { id: string; selected: boolean; canAdd: boolean },
>(
  options: Option[] | undefined,
  term: TermStatusDetail | null,
  existingTermIds: string[] = [],
): Option[] =>
  options?.filter((row) => {
    if (row.selected) return false
    if (term && term.status !== "CANCELLED") return true
    return row.canAdd && (term ? row.id === term.termId : !existingTermIds.includes(row.id))
  }) ?? []
