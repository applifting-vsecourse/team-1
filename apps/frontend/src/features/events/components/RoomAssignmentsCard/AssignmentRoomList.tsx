import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { Pagination } from "@/components/molecules/Pagination"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { type useRoomPaging } from "@/features/events/hooks/useRoomPaging"

import { RoomCard } from "./RoomCard"
import { RoomSearch } from "./RoomSearch"
import { RoomTable } from "./RoomTable"
import { RoomTableRow } from "./RoomTableRow"
import type { AssignmentRoomProps } from "./types"

/** The rooms of the term: a search, a table on a desktop, cards on a phone, and their pages. */
export function AssignmentRoomList({
  search,
  onSearchChange,
  pages,
  roomProps,
}: {
  search: string
  onSearchChange: (value: string) => void
  pages: ReturnType<typeof useRoomPaging<AssignmentRoom>>
  roomProps: (room: AssignmentRoom) => AssignmentRoomProps
}) {
  const { t } = useTranslation("events")
  const listRef = useRef<HTMLDivElement>(null)
  return (
    <div
      ref={listRef}
      className="flex min-w-0 flex-1 scroll-mt-32 flex-col gap-3 md:scroll-mt-24"
    >
      <RoomSearch
        value={search}
        onChange={onSearchChange}
      />
      {pages.total === 0 ? (
        <p className="text-sm text-muted-foreground">{t("roomAssignments.noMatch")}</p>
      ) : null}
      <RoomTable>
        {pages.pageItems.map((room) => (
          <RoomTableRow
            key={room.id}
            {...roomProps(room)}
          />
        ))}
      </RoomTable>
      <ul className="flex flex-col gap-3 lg:hidden">
        {pages.pageItems.map((room) => (
          <RoomCard
            key={room.id}
            {...roomProps(room)}
          />
        ))}
      </ul>
      <Pagination
        isCompact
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
  )
}
