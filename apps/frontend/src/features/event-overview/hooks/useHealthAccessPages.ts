import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import {
  healthAccessPageQueryOptions,
  type HealthAccessOwner,
} from "@/features/event-overview/api/healthAccessLog"

/** The pages of the access records, kept consistent while new records are written. */
export function useHealthAccessPages(owner: HealthAccessOwner) {
  // `upTo` and `total` are what the first page showed when it was left.
  const [{ page, upTo, total }, setView] = useState<{
    page: number
    upTo?: string
    total?: number
  }>({ page: 0 })
  const query = useQuery({
    ...healthAccessPageQueryOptions(owner, page, upTo),
    placeholderData: keepPreviousData,
  })
  const { data, isFetching, isPlaceholderData } = query
  // A write committed late can carry a time older than `upTo` and shift the rows of the later
  // pages; the growing count gives it away, so start again from the first page.
  if (page > 0 && !isFetching && !isPlaceholderData && data && data.total !== total) {
    setView({ page: 0 })
  }
  const changePage = (next: number) => {
    // The first page is always the newest; leaving it pins the others to what it showed.
    if (next === 0) return setView({ page: 0 })
    if (page > 0) return setView({ page: next, upTo, total })
    if (isPlaceholderData || !data) return
    setView({ page: next, upTo: data.items[0]?.id, total: data.total })
  }
  // Until the first page arrives, `data` is still the page left behind and the others have
  // nothing to be counted from.
  const isAwaitingFirstPage = page === 0 && isPlaceholderData
  return { page, changePage, isAwaitingFirstPage, ...query }
}
