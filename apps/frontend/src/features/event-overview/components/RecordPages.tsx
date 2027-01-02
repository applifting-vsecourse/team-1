import { useEffect, useRef, type ReactNode } from "react"

import { LoadingState } from "@/components/molecules/LoadingState"
import { Card } from "@/components/ui/card"

import { PaymentListPagination } from "@/features/event-overview/components/PaymentListPagination"

type RecordPagesProps = {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  /** The chosen page is on its way: its place loads, the pagination stays. */
  isPageLoading?: boolean
  /** The other pages are counted from the first one, so a click made before it arrives would be dropped. */
  isPaginationDisabled?: boolean
  /** A dialog draws the records straight on its surface, without a card of their own. */
  layout?: "page" | "dialog"
  /** The rows of the page. */
  children: ReactNode
}

/** A page of records with the pagination under it; turning the page goes back to its first row. */
export function RecordPages({
  page,
  pageSize,
  total,
  onPageChange,
  isPageLoading = false,
  isPaginationDisabled = false,
  layout = "page",
  children,
}: RecordPagesProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const shownPage = useRef(page)
  // The pagination sits under the list, so another page would otherwise open at its end.
  useEffect(() => {
    if (isPageLoading || shownPage.current === page) return
    shownPage.current = page
    listRef.current?.scrollIntoView?.()
  }, [isPageLoading, page])

  const isDialog = layout === "dialog"
  const content = (
    <>
      {isPageLoading ? <LoadingState /> : children}
      <fieldset
        disabled={isPaginationDisabled}
        className="min-w-0"
      >
        <PaymentListPagination
          className={isDialog ? undefined : "border-t border-border p-4 md:px-4"}
          page={page}
          pageCount={Math.ceil(total / pageSize)}
          pageSize={pageSize}
          total={total}
          onPageChange={onPageChange}
        />
      </fieldset>
    </>
  )
  if (isDialog) {
    return (
      <div
        ref={listRef}
        className="flex flex-col gap-4"
      >
        {content}
      </div>
    )
  }
  return (
    // Below lg the margin clears the sticky header and section switcher.
    <Card
      ref={listRef}
      className="scroll-mt-16 gap-0 overflow-hidden p-0 max-lg:scroll-mt-32"
    >
      {content}
    </Card>
  )
}
