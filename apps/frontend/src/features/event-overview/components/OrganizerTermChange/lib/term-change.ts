import type { TermChangeOption } from "@/features/event-overview/api/termChange"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

/**
 * What the organizer does with the terms of an application: swaps a current one, restores
 * a cancelled one, or adds a new one.
 */
export type TermChangeAction = "swap" | "restore" | "add"

export const termChangeAction = (term: TermStatusDetail | null): TermChangeAction =>
  !term ? "add" : term.status === "CANCELLED" ? "restore" : "swap"

/** The terms the application can change to: none of its current ones, a full one included. */
export function termChangeCandidates(
  options: TermChangeOption[],
  term: TermStatusDetail | null,
  existingTermIds: string[] = [],
): TermChangeOption[] {
  const action = termChangeAction(term)
  // The row can already be active while the options still have it as cancelled.
  if (action === "swap" && !options.some((row) => row.selected && row.id === term?.termId)) {
    return []
  }
  return options.filter((row) => {
    if (row.selected) return false
    if (action === "swap") return true
    return (
      row.canAdd &&
      (action === "restore" ? row.id === term?.termId : !existingTermIds.includes(row.id))
    )
  })
}

/** The terms to send: a swap keeps the other current ones, adding and restoring send only the new one. */
export function nextTermIds(
  options: TermChangeOption[],
  term: TermStatusDetail | null,
  nextId: string | undefined,
): string[] {
  if (!nextId) return []
  if (termChangeAction(term) !== "swap") return [nextId]
  const kept = options.filter((row) => row.selected && row.id !== term?.termId)
  return [...kept.map((row) => row.id), nextId]
}
