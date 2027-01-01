import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { NightlyRoomIcon } from "@/features/events/components/NightlyRoomIcon"
import { RoomStatusIcon } from "@/features/events/components/RoomStatusIcon"

/** Gender, individual accommodation and lock of a room, next to its name. */
export function RoomBadges({ room }: { room: AssignmentRoom }) {
  const { t } = useTranslation("events")
  return (
    <>
      {room.gender ? <NightlyRoomIcon gender={room.gender} /> : null}
      {room.individual ? <Badge variant="secondary">{t("rooms.individual")}</Badge> : null}
      {room.isLocked ? (
        <RoomStatusIcon
          kind="room"
          name={room.name}
        />
      ) : null}
    </>
  )
}
