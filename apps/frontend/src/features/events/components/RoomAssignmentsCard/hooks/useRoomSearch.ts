import { useNavigate, useSearch } from "@tanstack/react-router"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { useRoomPaging, type RoomPaging } from "@/features/events/hooks/useRoomPaging"

/** The rooms whose name matches the search from the URL, and one page of them. */
export function useRoomSearch({
  rooms,
  isFetching,
  paging,
}: {
  rooms: AssignmentRoom[] | undefined
  isFetching: boolean
  paging: RoomPaging | undefined
}) {
  const { roomQ: search = "" } = useSearch({ strict: false })
  const navigate = useNavigate()
  const matchingRooms = (rooms ?? []).filter((room) =>
    room.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  // Pages are for the screen only: this view prints the sheet RoomsPage renders (RoomsOverview with
  // isPrintOnly), which has every room.
  const pages = useRoomPaging({
    rooms: matchingRooms,
    total: isFetching ? undefined : rooms?.length,
    paging,
    resetKey: search,
  })
  const changeSearch = (next: string) => {
    void navigate({
      to: ".",
      resetScroll: false,
      search: (previous) => ({ ...previous, roomQ: next || undefined, page: undefined }),
      replace: true,
    })
  }
  return { search, changeSearch, pages }
}
