import type { Overpayment } from "@/features/event-overview/api/overpayments"
import { paymentSearch } from "@/features/event-overview/lib/payment-search"

export const ALL_OVERPAYMENT_TERMS = "all"

export type TermOption = { id: string; name: string | null; startsOn: string; endsOn: string }

export const overpaymentRowKey = (entry: Pick<Overpayment, "applicationId" | "termId">) =>
  `${entry.applicationId}:${entry.termId}`

export function selectOverpayments(
  entries: Overpayment[],
  terms: TermOption[],
  search: string,
  termId: string,
) {
  const options = new Map(terms.map((term) => [term.id, term]))
  for (const entry of entries) {
    if (!options.has(entry.termId)) {
      options.set(entry.termId, {
        id: entry.termId,
        name: entry.termName,
        startsOn: entry.startsOn,
        endsOn: entry.endsOn,
      })
    }
  }

  const searchFilter = paymentSearch(search, entries)
  const isTermFiltered = termId !== ALL_OVERPAYMENT_TERMS

  return {
    options: [...options.values()],
    matches: entries.filter(
      (entry) => (!isTermFiltered || entry.termId === termId) && searchFilter.matches(entry),
    ),
    total: entries.reduce((sum, entry) => sum + entry.amountCzk, 0),
    applicationCount: new Set(entries.map((entry) => entry.applicationId)).size,
    isFiltered: searchFilter.hasSearch || isTermFiltered,
  }
}
