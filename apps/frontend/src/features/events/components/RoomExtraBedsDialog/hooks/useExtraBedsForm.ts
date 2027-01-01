import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import { setExtraBeds, type Room, type TermRooms } from "@/features/events/api/rooms"
import { MAX_EXTRA_BEDS } from "@/features/events/components/RoomExtraBedsDialog/constants"

export function useExtraBedsForm({
  term,
  room,
  onClose,
  onSaved,
}: {
  term: TermRooms
  room: Room
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { t } = useTranslation("events")
  const [value, setValue] = useState(String(room.extraBeds || 1))
  const [error, setError] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (extraBeds: number) => setExtraBeds(term.eventId, term.termId, room.id, extraBeds),
    onSuccess: onSaved,
  })
  const save = async (extraBeds: number) => {
    try {
      await mutation.mutateAsync(extraBeds)
    } catch {
      return
    }
    notify.success(t("rooms.extraBedsSaved"))
    onClose()
  }
  const submit = () => {
    if (!/^\d+$/.test(value.trim()) || Number(value) < 1 || Number(value) > MAX_EXTRA_BEDS) {
      setError(t("rooms.extraBedsError"))
      return
    }
    setError(null)
    void save(Number(value))
  }
  return {
    value,
    change: (next: string) => {
      setValue(next)
      setError(null)
    },
    error,
    submit,
    remove: () => void save(0),
    isPending: mutation.isPending,
    saveError: mutation.error,
  }
}
