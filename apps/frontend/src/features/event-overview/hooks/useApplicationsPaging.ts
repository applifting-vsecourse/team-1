import { useEffect } from "react"

import { PAGE_SIZE, usePagination } from "@/hooks/usePagination"

import type { ListedApplication } from "@/features/event-overview/api/applications"

/**
 * The pages of the applications list. The page is in the URL (1-based, absent for the first), apart
 * from the filters, so the caller turns a page index into the next search.
 */
export function useApplicationsPaging({
  applications,
  urlPage,
  onPageChange,
}: {
  /** In the order of the list; undefined until loaded. */
  applications: ListedApplication[] | undefined
  urlPage: number | undefined
  /** `isPush`: a new history entry (turning the page); falling back replaces the current one. */
  onPageChange: (page: number | undefined, options: { isPush: boolean }) => void
}) {
  const requested = (urlPage ?? 1) - 1
  const changeTo = (index: number, isPush: boolean) =>
    onPageChange(index > 0 ? index + 1 : undefined, { isPush })
  const paging = usePagination(applications ?? [], "", PAGE_SIZE, {
    page: requested,
    setPage: (index) => changeTo(index, true),
  })
  // A page past the end (rows deleted, an old link) falls back to the last one that exists.
  const isPastEnd = applications !== undefined && requested > paging.page
  useEffect(() => {
    if (isPastEnd) changeTo(paging.page, false)
  })
  return paging
}
