import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/** The term a view works on: the filtered one, or the only one there is (no choice to make). */
const chosenTerm = (terms: TermOccupancy[], termId: string | undefined) =>
  termId ? terms.find((term) => term.id === termId) : terms.length === 1 ? terms[0] : undefined

const activeKeys = (filters: ApplicationsSearch) =>
  Object.entries(filters).flatMap(([key, value]) => (value ? [key] : []))

export type ApplicationsView = ReturnType<typeof applicationsView>

/** What the filters turn the list into: the queue to evaluate, the waitlist or all applications. */
export function applicationsView(
  filters: ApplicationsSearch,
  terms: TermOccupancy[],
  isAutomatic: boolean,
) {
  const isQueue = filters.status === "TO_EVALUATE"
  const isWaitlist = filters.status === "WAITLISTED"
  // The status of these two views is the view itself, not a filter to remove.
  const isStatusLocked = isQueue || isWaitlist
  const keys = activeKeys(filters)
  const clearedFilters: ApplicationsSearch = isStatusLocked ? { status: filters.status } : {}
  return {
    isQueue,
    isWaitlist,
    /** An automatically evaluated term explains its capacity and lists by receipt. */
    automaticTerm:
      isAutomatic && !filters.status && !filters.view
        ? terms.find((term) => term.id === filters.term)
        : undefined,
    /** Deciding in bulk works on one term: the free beds belong to a term. */
    bulkTerm: isQueue ? chosenTerm(terms, filters.term) : undefined,
    /** Filling a freed bed works on one term of the waitlist, like deciding in bulk. */
    substituteTerm: isWaitlist ? chosenTerm(terms, filters.term) : undefined,
    hasFilters: keys.length > 0,
    hasRemovableFilters: keys.some((key) => !(key === "status" && isStatusLocked)),
    /** Only the filter of individual accommodation is set: nobody has asked for it. */
    isOnlyIndividual: keys.length === 1 && filters.accommodation === "INDIVIDUAL",
    /** The filters after "clear": the view stays. */
    clearedFilters,
  }
}
