import type { Room, TermRooms } from "@/features/events/api/rooms"
import type { useRoomLockToggle } from "@/features/events/components/RoomsManager/hooks/useRoomLockToggle"
import type { useRoomGroupActions } from "@/features/events/hooks/useRoomGroupActions"
import type { useRoomSettingsDialogs } from "@/features/events/hooks/useRoomSettingsDialogs"

import { RoomRowMenu } from "./RoomRowMenu"

/** The menu of one room: the lock is switched at once, the rest opens a dialog. */
export function RoomRowActions({
  term,
  room,
  roomLock,
  groups,
  dialogs,
}: {
  term: TermRooms
  room: Room
  roomLock: ReturnType<typeof useRoomLockToggle>
  groups: ReturnType<typeof useRoomGroupActions>
  dialogs: ReturnType<typeof useRoomSettingsDialogs>
}) {
  return (
    <RoomRowMenu
      name={room.name}
      roomType={groups.roomType(room)}
      gender={room.individual ? null : room.gender}
      canAssignGroup={groups.canAssignGroup(room.id)}
      isLocked={room.isLocked}
      isLockPending={roomLock.isPending}
      onAction={(action, trigger) => {
        if (action === "toggleLock") {
          roomLock.mutate({ termId: term.termId, room })
        } else if (action === "assignGroup") {
          dialogs.rememberTrigger(trigger)
          groups.openGroup(room.id)
        } else {
          dialogs.open({ kind: action, room }, trigger)
        }
      }}
    />
  )
}
