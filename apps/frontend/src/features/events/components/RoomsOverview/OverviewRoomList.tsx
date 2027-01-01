import type { RefObject } from "react"

import { Pagination } from "@/components/molecules/Pagination"
import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { type useBulkRoomRemoval } from "@/features/events/components/RoomsOverview/hooks/useBulkRoomRemoval"
import { isSplitOnPaper } from "@/features/events/components/RoomsOverview/lib/print-chunks"
import { type useRoomPaging } from "@/features/events/hooks/useRoomPaging"

import { RoomListColumns } from "./RoomListColumns"
import { RoomMetrics } from "./RoomMetrics"
import { RoomOverviewCard } from "./RoomOverviewCard"
import { SelectEmptyRooms } from "./SelectEmptyRooms"
import type { RoomControls } from "./types"

/** The rooms with their beds: one page of them on screen, all of them on paper. */
export function OverviewRoomList({
  rooms,
  pages,
  selection,
  listRef,
  isInRoomList,
  isPrintOnly,
  controlsOf,
}: {
  rooms: AssignmentRoom[]
  pages: ReturnType<typeof useRoomPaging<AssignmentRoom>>
  /** The bulk removal of empty rooms, where it is offered. */
  selection?: ReturnType<typeof useBulkRoomRemoval>
  listRef: RefObject<HTMLUListElement | null>
  isInRoomList: boolean
  isPrintOnly: boolean
  controlsOf: (room: AssignmentRoom) => RoomControls
}) {
  const roomsOnScreen = new Set(pages.pageItems.map((room) => room.id))
  const selectableOnPage = selection?.selectable.filter((room) => roomsOnScreen.has(room.id)) ?? []
  const selectedOnPage = selectableOnPage.filter((room) => selection?.selectedIds.has(room.id))
  return (
    <>
      {selection && selection.selectable.length > 0 ? (
        <SelectEmptyRooms
          count={selection.selectable.length}
          selectedCount={selection.selected.length}
          onChange={(isChecked) => selection.update(selection.selectable, isChecked)}
        />
      ) : null}
      {isInRoomList ? (
        <RoomListColumns>
          {selection ? (
            <SelectEmptyRooms
              isPage
              count={selectableOnPage.length}
              selectedCount={selectedOnPage.length}
              onChange={(isChecked) => selection.update(selectableOnPage, isChecked)}
            />
          ) : null}
        </RoomListColumns>
      ) : (
        <RoomMetrics rooms={rooms} />
      )}
      <ul
        ref={listRef}
        tabIndex={-1}
        className={cn(
          "scroll-mt-32 md:scroll-mt-24 print:block print:columns-2 print:gap-4",
          isInRoomList
            ? "divide-y divide-border border-y border-border print:divide-y-0 print:border-0"
            : "grid items-start gap-3 md:grid-cols-2",
        )}
      >
        {rooms.map((room) => (
          <li
            key={room.id}
            // A room that fits a page is never split; a longer one takes the whole width (a column spanner) and
            // is split between its chunks of beds (see RoomOverviewCard).
            className={cn(
              isSplitOnPaper(room)
                ? "print:mb-4 print:[column-span:all]"
                : "print:mb-4 print:break-inside-avoid",
              // Rooms of the other pages are only for the paper.
              !roomsOnScreen.has(room.id) && "hidden print:block",
            )}
          >
            <RoomOverviewCard
              room={room}
              isCompact={isInRoomList}
              controls={isPrintOnly || !roomsOnScreen.has(room.id) ? undefined : controlsOf(room)}
            />
          </li>
        ))}
      </ul>
      {isPrintOnly || pages.pageCount <= 1 ? null : (
        <div className="print:hidden">
          <Pagination
            // Compact: on a phone three page numbers fit one row.
            isCompact
            isCentered
            page={pages.page}
            pageCount={pages.pageCount}
            pageSize={pages.pageSize}
            total={pages.total}
            onPageChange={(next) => {
              pages.setPage(next)
              listRef.current?.scrollIntoView?.({ block: "start" })
            }}
          />
        </div>
      )}
    </>
  )
}
