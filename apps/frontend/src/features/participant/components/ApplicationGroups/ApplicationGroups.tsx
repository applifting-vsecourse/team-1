import { useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Pagination } from "@/components/molecules/Pagination"
import { Button } from "@/components/ui/button"
import { usePagination } from "@/hooks/usePagination"

import type { MyApplication } from "@/features/participant/api/applications"
import { EventApplications } from "@/features/participant/components/ApplicationGroups/EventApplications"
import {
  groupByEvent,
  isCancelled,
} from "@/features/participant/components/ApplicationGroups/lib/application-groups"
import { PaymentReminders } from "@/features/participant/components/PaymentReminders/PaymentReminders"

/** The applications of one view, a card per event; the cancelled ones wait behind a button. */
export function ApplicationGroups({
  applications,
  emptyText,
  renderBoardBadge,
}: {
  applications: MyApplication[]
  emptyText: string
  renderBoardBadge?: (applicationId: string) => ReactNode
}) {
  const { t } = useTranslation("participant")
  const [isShowingCancelled, setIsShowingCancelled] = useState(false)
  const cancelledCount = applications.filter(isCancelled).length
  const shown = isShowingCancelled
    ? applications
    : applications.filter((application) => !isCancelled(application))
  const { pageItems, ...pagination } = usePagination(shown)
  return (
    <>
      {shown.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">{emptyText}</p>
      ) : null}
      <PaymentReminders applications={shown} />
      {groupByEvent(pageItems).map((group) => (
        <EventApplications
          key={group.id}
          group={group}
          renderBoardBadge={renderBoardBadge}
        />
      ))}
      <Pagination
        {...pagination}
        onPageChange={pagination.setPage}
      />
      {cancelledCount > 0 ? (
        <Button
          variant="ghost"
          className="self-start"
          aria-expanded={isShowingCancelled}
          onClick={() => setIsShowingCancelled((isShowing) => !isShowing)}
        >
          {t(isShowingCancelled ? "list.hideCancelled" : "list.showCancelled", {
            count: cancelledCount,
          })}
        </Button>
      ) : null}
    </>
  )
}
