import { useId, useState } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Pagination } from "@/components/molecules/Pagination"
import { Card } from "@/components/ui/card"
import { PAGE_SIZE, usePagination } from "@/hooks/usePagination"
import { useApplicationListLink } from "@/lib/application-detail-link"

import type { TransportParticipant } from "@/features/transport/api/transport"

import { TransportParticipantContact } from "./TransportParticipantContact"

// Figma (Design system v2): Účastníci spoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-19008 (360 px: 28045-19362)
export function TransportParticipantTable({
  eventId,
  transportId,
  transportName,
  participants,
  summary,
  page,
  onPageChange,
}: {
  eventId: string
  transportId: string
  transportName: string
  participants: TransportParticipant[]
  summary: string
  page: number
  onPageChange: (page: number) => void
}) {
  const { t } = useTranslation("transport")
  const summaryId = useId()
  const { pageItems, ...pagination } = usePagination(participants, "", PAGE_SIZE, {
    page,
    setPage: onPageChange,
  })
  const detailLink = useApplicationListLink(eventId, "transport", undefined, transportId)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <h2
        id={summaryId}
        aria-live="polite"
        className="px-4 py-3 font-semibold wrap-anywhere"
      >
        {summary}
      </h2>
      {participants.length === 0 ? (
        <EmptyState message={t("noSearchResults")} />
      ) : (
        <>
          <ul
            aria-labelledby={summaryId}
            className="divide-y border-t"
          >
            {pageItems.map((participant) => {
              const { applicationId, name } = participant
              return (
                <li
                  key={applicationId}
                  className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2 hover:bg-muted"
                >
                  <div className="flex min-w-0 flex-col wrap-anywhere">
                    <Link
                      {...detailLink(applicationId)}
                      className="w-fit font-semibold underline underline-offset-2 after:absolute after:inset-0"
                    >
                      {name}
                    </Link>
                    <span className="text-sm text-muted-foreground">{transportName}</span>
                  </div>
                  <TransportParticipantContact
                    participant={participant}
                    isExpanded={expandedIds.has(applicationId)}
                    onToggle={(shouldExpand) => {
                      setExpandedIds((current) => {
                        const next = new Set(current)
                        if (shouldExpand) next.add(applicationId)
                        else next.delete(applicationId)
                        return next
                      })
                    }}
                  />
                </li>
              )
            })}
          </ul>
          {pagination.pageCount > 1 && (
            <div className="border-t p-4">
              <Pagination
                {...pagination}
                onPageChange={onPageChange}
              />
            </div>
          )}
        </>
      )}
    </Card>
  )
}
