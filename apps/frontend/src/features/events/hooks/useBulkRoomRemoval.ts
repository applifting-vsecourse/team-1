import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { deleteRooms, type RemovedRooms, type TermRooms } from "@/features/events/api/rooms"
import { occupiedBeds } from "@/features/events/components/room-assignment-labels"

export function useBulkRoomRemoval(
  term: TermRooms,
  rooms: AssignmentRoom[],
  onDeleted: (() => Promise<void>) | undefined,
) {
  const { t } = useTranslation("events")
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set())
  const [confirmation, setConfirmation] = useState<AssignmentRoom[] | null>(null)
  const [result, setResult] = useState<RemovedRooms | null>(null)
  const selectable = rooms.filter((room) => occupiedBeds(room) === 0)
  const selected = selectable.filter((room) => ids.has(room.id))
  const selectedIds = new Set(selected.map((room) => room.id))
  const mutation = useMutation({
    mutationFn: (rooms: AssignmentRoom[]) =>
      deleteRooms(
        term.eventId,
        term.termId,
        rooms.map((room) => room.id),
        rooms.filter((room) => room.isLocked).map((room) => room.id),
      ),
    onError: async (error) => {
      if (apiErrorCode(error) !== "FORBIDDEN") return
      setIds(new Set())
      setConfirmation(null)
      notify.error(error.message)
      await onDeleted?.()
    },
    onSuccess: async (removed) => {
      await onDeleted?.()
      setIds(new Set())
      setConfirmation(null)
      setResult(removed.skipped.length > 0 ? removed : null)
      if (removed.skipped.length === 0) {
        notify.success(t("rooms.bulkRemove.deleted", { count: removed.deletedCount }))
      }
    },
  })
  return {
    selected,
    selectedIds,
    selectable,
    confirmation,
    result,
    dismissResult: () => setResult(null),
    update: (rooms: AssignmentRoom[], isChecked: boolean) => {
      const next = new Set(selectedIds)
      for (const room of rooms) {
        if (isChecked) next.add(room.id)
        else next.delete(room.id)
      }
      setIds(next)
    },
    clear: () => setIds(new Set()),
    open: () => {
      mutation.reset()
      setConfirmation(selected)
    },
    close: () => setConfirmation(null),
    confirm: () => {
      if (confirmation) mutation.mutate(confirmation)
    },
    isPending: mutation.isPending,
    error: mutation.error,
  }
}
