import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { RoomStatusIcon } from "@/features/events/components/RoomStatusIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"

/** Gender, individual accommodation and lock of a room, next to its name. */
export function RoomBadges({ room }: { room: AssignmentRoom }) {
  const { t } = useTranslation("events")
  const { roomGenderLabel } = useAssignmentLabels()
  return (
    <>
      {room.gender ? <Badge variant="secondary">{roomGenderLabel(room.gender)}</Badge> : null}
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
