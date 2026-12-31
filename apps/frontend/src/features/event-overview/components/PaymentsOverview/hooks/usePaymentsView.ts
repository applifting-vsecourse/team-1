import { useRememberedView } from "@/hooks/useRememberedView"

import {
  NO_PAYMENT_FILTERS,
  type PaymentFilters,
  type PaymentFilterTerms,
} from "@/features/event-overview/components/PaymentsOverview/lib/payment-filters"

/** The filters and the page of the payments table, remembered for the browser tab. */
export function usePaymentsView(eventId: string, terms: PaymentFilterTerms) {
  const [{ page, ...filters }, setView] = useRememberedView<PaymentFilters & { page: number }>(
    `${eventId}:payments`,
    { ...NO_PAYMENT_FILTERS, page: 0 },
  )
  const setFilters = (patch: Partial<PaymentFilters>) => setView({ ...patch, page: 0 })
  // A remembered term can be deleted meanwhile: it would hide every row, with no chip on a phone.
  if (filters.termId !== "ALL" && terms && !terms.some((term) => term.id === filters.termId)) {
    setFilters({ termId: "ALL" })
  }
  return {
    filters,
    setFilters,
    /** Only these filters: the others are cleared. */
    showOnly: (patch: Partial<PaymentFilters>) => setFilters({ ...NO_PAYMENT_FILTERS, ...patch }),
    page,
    setPage: (next: number) => setView({ page: next }),
  }
}
