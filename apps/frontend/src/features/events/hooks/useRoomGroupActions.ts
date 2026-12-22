import { useState } from "react"
import { useTranslation } from "react-i18next"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { Room } from "@/features/events/api/rooms"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"

export function useRoomGroupActions({
  termId,
  rooms,
  isAvailable,
}: {
  termId?: string
  rooms?: AssignmentRoom[]
  isAvailable: boolean
}) {
  const { t } = useTranslation("events")
  const { roomGenderLabel } = useAssignmentLabels()
  const [source, setSource] = useState<{ termId: string; roomId: string } | null>(null)

  const roomType = (room: { individual?: boolean; gender: Room["gender"] }) => {
    if (room.individual) return t("rooms.individual")
    return room.gender ? roomGenderLabel(room.gender) : t("roomOverview.mixed")
  }

  return {
    roomType,
    groupSource:
      source && source.termId === termId
        ? rooms?.find(({ id }) => id === source.roomId)
        : undefined,
    canAssignGroup: (roomId: string) =>
      isAvailable &&
      Boolean(rooms?.some(({ id, participants }) => id === roomId && participants.length > 0)),
    openGroup: (roomId: string) => {
      if (termId) setSource({ termId, roomId })
    },
    closeGroup: () => setSource(null),
  }
}
