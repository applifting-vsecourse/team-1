import { useTranslation } from "react-i18next"

import { Pagination } from "@/components/molecules/Pagination"
import { cn } from "@/lib/utils"

import type { UnassignedParticipant } from "@/features/events/api/room-assignments"
import { useUnassignedSearch } from "@/features/events/components/UnassignedPanel/hooks/useUnassignedSearch"

import { UnassignedRow } from "./UnassignedRow"
import { UnassignedSearch } from "./UnassignedSearch"

/** The participants without a room: a paged column, or all the names over the full width. */
export function UnassignedParticipants({
  eventId,
  unassigned,
  isFullWidth,
  isDisabled,
  highlightedParticipant,
  onAssign,
}: {
  eventId: string
  unassigned: UnassignedParticipant[]
  isFullWidth: boolean
  isDisabled: boolean
  highlightedParticipant?: string
  onAssign?: (participant: UnassignedParticipant) => void
}) {
  const { t } = useTranslation("events")
  const { search, changeSearch, found, paging, shouldShowSearch } = useUnassignedSearch(unassigned)
  const rows = isFullWidth ? found : paging.pageItems
  return (
    <>
      {shouldShowSearch ? (
        <UnassignedSearch
          value={search}
          onChange={changeSearch}
        />
      ) : null}
      {found.length === 0 ? (
        <p className="border-t border-border px-3 pt-3 pb-4 text-sm text-muted-foreground">
          {t("roomAssignments.noPersonMatch")}
        </p>
      ) : null}
      <ul
        className={cn(
          // Narrow list: the search row has its own bottom edge when it is shown.
          !isFullWidth && shouldShowSearch && "border-t border-border",
          // Full width: every row draws its own top edge, so a grid of columns has one line.
          isFullWidth && "grid sm:grid-cols-2 lg:grid-cols-3 [&>li]:border-t [&>li]:border-border",
        )}
      >
        {rows.map((participant, index) => (
          <UnassignedRow
            eventId={eventId}
            key={participant.applicationTermId}
            participant={participant}
            isHighlighted={participant.applicationTermId === highlightedParticipant}
            isFirst={isFullWidth || index === 0}
            isDisabled={isDisabled}
            onAssign={onAssign ? () => onAssign(participant) : undefined}
          />
        ))}
      </ul>
      {!isFullWidth && paging.pageCount > 1 ? (
        <div className="border-t border-border px-2 py-3">
          <Pagination
            isCompact
            page={paging.page}
            pageCount={paging.pageCount}
            pageSize={paging.pageSize}
            total={paging.total}
            onPageChange={paging.setPage}
          />
        </div>
      ) : null}
    </>
  )
}
