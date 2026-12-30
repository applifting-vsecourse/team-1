import { useQueries } from "@tanstack/react-query"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import {
  substitutesQueryOptions,
  type Substitute,
  type SubstituteList,
} from "@/features/event-overview/api/substitutes"

export type WaitlistOffer = {
  term: TermOccupancy
  list: SubstituteList
  substitute: Substitute
}

export function useWaitlistOffers(eventId: string, terms: TermOccupancy[], termId?: string) {
  const availableTerms = terms.filter((term) => {
    if (termId && term.id !== termId) return false
    return term.byGender
      ? term.byGender.FEMALE.free > 0 || term.byGender.MALE.free > 0
      : term.free > 0
  })
  const lists = useQueries({
    queries: availableTerms.map((term) => substitutesQueryOptions(eventId, term.id)),
  })
  const byApplication = new Map<string, WaitlistOffer[]>()
  lists.forEach(({ data: list }, index) => {
    const term = availableTerms[index]
    if (!list || !term) return
    for (const substitute of list.items) {
      const current = byApplication.get(substitute.applicationId) ?? []
      current.push({ term, list, substitute })
      byApplication.set(substitute.applicationId, current)
    }
  })

  return byApplication
}
