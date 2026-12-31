import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { saveRoomGroup, type RoomGroupOptions } from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/lib/room-assignment-labels"
import { joinList } from "@/features/events/lib/room-assignment-terms"
import { groupCommand } from "@/features/events/lib/room-group-selection"

/** Moves the chosen people into the room in all the chosen terms at once. */
export function useSaveRoomGroup({
  eventId,
  termId,
  roomId,
  roomName,
  participants,
  destinations,
  onSaved,
}: {
  eventId: string
  termId: string
  roomId: string
  roomName: string
  participants: RoomGroupOptions["participants"]
  destinations: Parameters<typeof groupCommand>[0]
  onSaved: () => void
}) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => saveRoomGroup(eventId, termId, roomId, groupCommand(destinations)),
    onSuccess: () => {
      const ids = new Set(
        destinations.flatMap(({ people }) => people.map(({ applicationId }) => applicationId)),
      )
      const names = joinList(
        participants.filter(({ applicationId }) => ids.has(applicationId)).map(participantName),
        t("roomAssignments.and"),
      )
      notify.success(
        t("roomGroup.success"),
        t("roomGroup.successDetail", {
          names,
          room: roomName,
          terms: t("roomGroup.termContext", { count: destinations.length }),
        }),
      )
      onSaved()
      void client.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
    },
  })
}
