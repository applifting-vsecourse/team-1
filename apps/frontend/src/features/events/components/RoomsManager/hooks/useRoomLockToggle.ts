import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { setRoomLock, type Room } from "@/features/events/api/rooms"

export function useRoomLockToggle(eventId: string) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ termId, room }: { termId: string; room: Room }) =>
      setRoomLock(eventId, termId, room.id, !room.isLocked),
    onSuccess: () => client.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
    onError: (error) => notify.error(t("rooms.saveFailed"), error.message),
  })
}
