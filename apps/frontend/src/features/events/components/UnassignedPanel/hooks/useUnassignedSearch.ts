import { useNavigate, useSearch } from "@tanstack/react-router"

import { usePagination } from "@/hooks/usePagination"

import type { UnassignedParticipant } from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/lib/room-assignment-labels"

/** The unassigned list is paged and searchable: a camp can have hundreds of people. */
const UNASSIGNED_PAGE_SIZE = 10

/** The search and the page of the unassigned participants, both kept in the URL. */
export function useUnassignedSearch(unassigned: UnassignedParticipant[]) {
  const { personQ: search = "", personPage = 1 } = useSearch({ strict: false })
  const navigate = useNavigate()
  const found = unassigned.filter((participant) =>
    participantName(participant).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  const paging = usePagination(found, search, UNASSIGNED_PAGE_SIZE, {
    page: personPage - 1,
    setPage: (index) => {
      void navigate({
        to: ".",
        resetScroll: false,
        search: (previous) => ({ ...previous, personPage: index > 0 ? index + 1 : undefined }),
      })
    },
  })
  const changeSearch = (value: string) => {
    void navigate({
      to: ".",
      resetScroll: false,
      search: (previous) => ({
        ...previous,
        personQ: value || undefined,
        personPage: undefined,
      }),
      replace: true,
    })
  }
  return {
    search,
    changeSearch,
    found,
    paging,
    shouldShowSearch: unassigned.length > UNASSIGNED_PAGE_SIZE || search !== "",
  }
}
