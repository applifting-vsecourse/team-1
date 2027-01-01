import { termLine } from "@/lib/term-label"

import type { ChangeRequest } from "@/features/participant/api/changeRequests"

/**
 * The kind of the request follows from what it adds and removes: no new term is a cancellation
 * (of the whole application or of some terms), a new term is a change.
 */
export function describeRequest(request: ChangeRequest) {
  const removedIds = request.currentTermIds.filter((id) => !request.requestedTermIds.includes(id))
  const addedIds = request.requestedTermIds.filter((id) => !request.currentTermIds.includes(id))
  return {
    removedIds,
    addedIds,
    isCancel: addedIds.length === 0,
    isWholeApplication: request.requestedTermIds.length === 0,
  }
}

/** The terms of the request with these ids, in the given order, as one line. */
export const termLabels = (
  request: ChangeRequest,
  ids: string[],
  formatTerm: typeof termLine = termLine,
) =>
  ids
    .map((id) => {
      const term = request.terms.find((term) => term.id === id)
      return term ? formatTerm(term) : ""
    })
    .filter(Boolean)
    .join(", ")
