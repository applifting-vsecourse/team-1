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
  const availableTerms = terms.filter((term) => term.free > 0 && (!termId || term.id === termId))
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
