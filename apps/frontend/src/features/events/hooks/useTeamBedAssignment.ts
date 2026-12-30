import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"
import { eventKeys } from "@/lib/queryKeys"

import {
  setTeamBed,
  type AssignmentRoom,
  type AssignmentTeamMember,
} from "@/features/events/api/room-assignments"
import { useRoomLockConfirmation } from "@/features/events/hooks/useRoomLockConfirmation"

export function useTeamBedAssignment({
  eventId,
  termId,
  member,
  currentRoomId,
  rooms,
  onClose,
}: {
  eventId: string
  termId: string
  member: AssignmentTeamMember
  currentRoomId: string | null
  rooms: AssignmentRoom[]
  onClose: () => void
}) {
  const client = useQueryClient()
  const [selectedId, setSelectedId] = useState("")
  const roomLock = useRoomLockConfirmation()
  const [confirmedLocks, setConfirmedLocks] = useState<string[]>([])
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: ({
      isConfirmed,
      confirmedRoomIds,
    }: {
      isConfirmed: boolean
      confirmedRoomIds: string[]
    }) =>
      setTeamBed(
        eventId,
        termId,
        member.teamMemberTermId,
        selectedId,
        isConfirmed,
        confirmedRoomIds,
      ),
    onError: (error) => {
      if (apiErrorCode(error) === "ROOM_LOCKED") {
        setConfirmedLocks([])
        void client.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
      }
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
      onClose()
    },
  })
  const isConfirmationNeeded = apiErrorCode(mutation.error) === "TEAM_BED_OVER_CAPACITY"
  const isMove = currentRoomId !== null
  const current = rooms.find(({ id }) => id === currentRoomId)
  const selected = rooms.find(({ id }) => id === selectedId)
  const select = (id: string) => {
    setSelectedId(id)
    setConfirmedLocks([])
    mutation.reset()
  }
  const submit = () => {
    if (!selected || mutation.isPending) return
    const rooms = [current, selected].filter((room) => room && !confirmedLocks.includes(room.id))
    roomLock.confirm(
      {
        rooms,
        name: member.name,
        destination: selected.name,
        kind: isMove ? "move" : "assign",
      },
      (confirmedRoomIds) => {
        const allConfirmedRoomIds = [...confirmedLocks, ...confirmedRoomIds]
        setConfirmedLocks(allConfirmedRoomIds)
        mutation.mutate({
          isConfirmed: isConfirmationNeeded,
          confirmedRoomIds: allConfirmedRoomIds,
        })
      },
    )
  }
  return {
    selectedId,
    select,
    submit,
    isMove,
    isConfirmationNeeded,
    canSubmit: Boolean(selected) && !mutation.isPending,
    isPending: mutation.isPending,
    error: mutation.error,
    confirmationDialog: roomLock.dialog,
  }
}
