import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { roomCapacityIncreaseKey, type RoomCapacityIncrease } from "@/lib/room-capacity-increase"

import { roomsQueryOptions, type TermRooms } from "@/features/events/api/rooms"

/** What follows a change of the rooms: the refresh, and what the refreshed term says about it. */
export function useRoomChanges({
  eventId,
  term,
  onChanged,
}: {
  eventId: string
  term: TermRooms
  onChanged: () => Promise<void>
}) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  const previousIds = new Set(term.rooms.map((room) => room.id))
  const refreshedTerm = () => client.getQueryData(roomsQueryOptions(eventId, term.termId).queryKey)

  const announceCopied = async (sourceNames: string[]) => {
    await onChanged()
    const added = refreshedTerm()?.rooms.filter((room) => !previousIds.has(room.id)) ?? []
    const names = new Set(sourceNames)
    const isVerified = added.length === names.size && added.every((room) => names.has(room.name))
    notify.success(
      isVerified ? t("rooms.copy.doneCount", { count: added.length }) : t("rooms.copy.done"),
    )
  }

  const announceSaved = async (addedName?: string) => {
    await onChanged()
    const current = refreshedTerm()
    const added = current?.rooms.find(
      (room) => room.name === addedName && !previousIds.has(room.id),
    )
    if (current?.roomMode !== "GENDERED" || !added?.gender) return
    // The banner shows the new room's beds and the capacity the server returned; nothing is derived here.
    client.setQueryData<RoomCapacityIncrease>(roomCapacityIncreaseKey(eventId, term.termId), {
      gender: added.gender,
      addedBeds: added.beds,
      capacity: current.capacity,
    })
  }

  return { announceCopied, announceSaved }
}
