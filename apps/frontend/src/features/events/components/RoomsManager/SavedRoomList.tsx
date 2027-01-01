import { Card, CardContent } from "@/components/ui/card"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { RoomAssignmentsCard } from "@/features/events/components/RoomAssignmentsCard/RoomAssignmentsCard"
import type { useRoomLockToggle } from "@/features/events/components/RoomsManager/hooks/useRoomLockToggle"
import { expandableRoomIds } from "@/features/events/components/RoomsManager/lib/expandable-rooms"
import { RoomsOverview } from "@/features/events/components/RoomsOverview/RoomsOverview"
import type { useRoomGroupActions } from "@/features/events/hooks/useRoomGroupActions"
import type { useRoomOverviewNavigation } from "@/features/events/hooks/useRoomOverviewNavigation"
import type { RoomPaging } from "@/features/events/hooks/useRoomPaging"
import type { useRoomSettingsDialogs } from "@/features/events/hooks/useRoomSettingsDialogs"

import { RoomListHeader } from "./RoomListHeader"
import { RoomRowActions } from "./RoomRowActions"

export type RoomListOptions = {
  eventId: string
  term: TermRooms
  view: "assignment" | "overview"
  assignedRooms: AssignmentRoom[] | undefined
  navigation: ReturnType<typeof useRoomOverviewNavigation>
  groups: ReturnType<typeof useRoomGroupActions>
  paging: RoomPaging | undefined
  dialogs: ReturnType<typeof useRoomSettingsDialogs>
  onChanged: () => Promise<void>
}

export function SavedRoomList({
  eventId,
  term,
  view,
  assignedRooms,
  navigation,
  groups,
  dialogs,
  paging,
  onChanged,
  roomLock,
  canCopy,
  hasDraft,
}: RoomListOptions & {
  roomLock: ReturnType<typeof useRoomLockToggle>
  canCopy: boolean
  hasDraft: boolean
}) {
  const { isInspectingSavedRooms, openRoomIds, setOpenRoomIds, toggleBeds } = navigation
  const expandableIds = expandableRoomIds(view, term.rooms, assignedRooms)
  const isAnyBedListOpen = expandableIds.some((id) => openRoomIds.has(id))
  const canToggleBeds = expandableIds.length > 0 && (isInspectingSavedRooms || !hasDraft)
  const openNewRoom = (trigger: HTMLButtonElement) => dialogs.open({ kind: "add" }, trigger)
  const roomActions = (roomId: string) => {
    const room = term.rooms.find((item) => item.id === roomId)
    return room ? (
      <RoomRowActions
        term={term}
        room={room}
        roomLock={roomLock}
        groups={groups}
        dialogs={dialogs}
      />
    ) : null
  }
  const roomList = {
    term,
    openRoomIds,
    onToggleRoom: toggleBeds,
    paging,
    onAddRoom: openNewRoom,
    roomActions,
  }
  const listHeader = (
    <RoomListHeader
      eventId={eventId}
      roomMode={term.roomMode}
      isReadOnly={isInspectingSavedRooms}
      isAnyBedListOpen={isAnyBedListOpen}
      canCopy={canCopy}
      onToggleBeds={
        canToggleBeds ? () => setOpenRoomIds(isAnyBedListOpen ? [] : expandableIds) : undefined
      }
      onAddRoom={openNewRoom}
      onCopyRooms={(trigger) => dialogs.open({ kind: "copy" }, trigger)}
      onChangeMode={(trigger) =>
        dialogs.open(
          { kind: "mode", targetMode: term.roomMode === "GENDERED" ? "SHARED" : "GENDERED" },
          trigger,
        )
      }
    />
  )

  if (view === "overview") {
    return (
      <RoomsOverview
        key={term.termId}
        {...roomList}
        listHeader={listHeader}
        onRoomsDeleted={onChanged}
        isInRoomList
        isReadOnly={isInspectingSavedRooms}
        highlightedParticipant={navigation.highlightedParticipant}
      />
    )
  }
  return (
    <Card className="gap-0 pt-0 print:contents">
      {listHeader}
      <CardContent className="border-t border-border pt-4 print:hidden">
        <RoomAssignmentsCard {...roomList} />
      </CardContent>
    </Card>
  )
}
