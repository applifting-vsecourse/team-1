import { useEffect, useState } from "react"

import { PAGE_SIZE } from "@/hooks/usePagination"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { RoomsView } from "@/features/events/lib/rooms-search"

export function useRoomOverviewNavigation({
  eventId,
  termId,
  view,
  rooms,
  hasDraft,
  onSelectView,
}: {
  eventId: string
  termId?: string
  view: RoomsView
  rooms: readonly AssignmentRoom[] | undefined
  hasDraft: boolean
  onSelectView: (view: RoomsView, termId?: string, page?: number) => void
}) {
  const scope = `${eventId}:${termId}`
  const [selection, setSelection] = useState({ scope, view })
  const [highlightedParticipant, setHighlightedParticipant] = useState<string>()
  const [isInspectingSavedRooms, setIsInspectingSavedRooms] = useState(false)
  const [overviewPage, setOverviewPage] = useState(0)
  if (selection.scope !== scope || selection.view !== view) {
    setSelection({ scope, view })
    if (selection.scope !== scope || view !== "overview") {
      setHighlightedParticipant(undefined)
      setIsInspectingSavedRooms(false)
      setOverviewPage(0)
    }
  }
  useEffect(() => {
    if (!highlightedParticipant || view !== "overview") return
    const clearHighlight = () => setHighlightedParticipant(undefined)
    document.addEventListener("click", clearHighlight, true)
    return () => document.removeEventListener("click", clearHighlight, true)
  }, [highlightedParticipant, view])

  const bedsKey = `${view}:${termId}`
  const [beds, setBeds] = useState({ key: bedsKey, openIds: new Set<string>() })
  // Keep the room opened by the request until the new view renders.
  if (beds.key !== bedsKey && !(view === "requests" && highlightedParticipant)) {
    setBeds({ key: bedsKey, openIds: new Set() })
  }
  const setOpenRoomIds = (roomIds: readonly string[]) =>
    setBeds({ key: bedsKey, openIds: new Set(roomIds) })
  const toggleBeds = (roomId: string) =>
    setBeds(({ key, openIds }) => {
      const next = new Set(openIds)
      if (!next.delete(roomId)) next.add(roomId)
      return { key, openIds: next }
    })

  const showParticipant = (id: string) => {
    const roomIndex =
      rooms?.findIndex((room) =>
        room.participants.some((participant) => participant.applicationTermId === id),
      ) ?? -1
    const roomId = rooms?.[roomIndex]?.id
    const targetPage = roomIndex < 0 ? 0 : Math.floor(roomIndex / PAGE_SIZE)
    setIsInspectingSavedRooms(hasDraft)
    setHighlightedParticipant(id)
    setOverviewPage(targetPage)
    setBeds({ key: `overview:${termId}`, openIds: new Set(roomId ? [roomId] : []) })
    onSelectView("overview", termId, targetPage)
  }

  return {
    highlightedParticipant,
    isInspectingSavedRooms,
    overviewPaging: { page: overviewPage, onPageChange: setOverviewPage },
    openRoomIds: beds.openIds,
    setOpenRoomIds,
    toggleBeds,
    showParticipant,
  }
}
