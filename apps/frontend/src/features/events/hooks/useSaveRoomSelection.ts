import { useMutation, useQueryClient } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"
import { eventKeys } from "@/lib/queryKeys"

import { assignRoom, type AssignmentRoom } from "@/features/events/api/room-assignments"
import { toRoomMove, type OtherTermOffer } from "@/features/events/components/room-assignment-terms"
import { useRoomLockConfirmation } from "@/features/events/hooks/useRoomLockConfirmation"

export type RoomSelectionResult = { room: AssignmentRoom; isMoved: boolean; termCount: number }

export function useSaveRoomSelection({
  eventId,
  termId,
  applicationTermId,
  name,
  room,
  sourceRoom,
  moveSourceRoomId,
  isMove,
  isLockConfirmed,
  isExtraBedConfirmed,
  checked,
  onDone,
}: {
  eventId: string
  termId: string
  applicationTermId: string
  name: string
  room: AssignmentRoom | undefined
  sourceRoom: AssignmentRoom | undefined
  moveSourceRoomId?: string
  isMove: boolean
  isLockConfirmed?: boolean
  isExtraBedConfirmed: boolean
  checked: OtherTermOffer[]
  onDone: (result: RoomSelectionResult) => void
}) {
  const client = useQueryClient()
  const roomLock = useRoomLockConfirmation()
  const mutation = useMutation({
    mutationFn: (args: Parameters<typeof assignRoom>) => assignRoom(...args),
    onError: (error) => {
      const code = apiErrorCode(error)
      if (
        code === "ROOM_MOVE_OUTDATED" ||
        code === "ROOM_FULL" ||
        code === "ROOM_LOCKED" ||
        code === "FORBIDDEN"
      ) {
        return client.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
      }
    },
  })

  const save = () => {
    if (!room || mutation.isPending) return
    roomLock.confirm(
      {
        rooms: [sourceRoom, room, ...(!moveSourceRoomId ? checked.map(({ match }) => match) : [])],
        otherTerms: moveSourceRoomId ? checked : undefined,
        kind: isMove ? "move" : "assign",
        name,
        destination: room.name,
      },
      (confirmedRoomIds) =>
        mutation.mutate(
          [
            eventId,
            termId,
            applicationTermId,
            room.id,
            checked.map(({ other }) => other.termId),
            isExtraBedConfirmed,
            isLockConfirmed,
            confirmedRoomIds,
            moveSourceRoomId ? toRoomMove(moveSourceRoomId, checked) : undefined,
          ],
          { onSuccess: () => onDone({ room, isMoved: isMove, termCount: checked.length + 1 }) },
        ),
    )
  }
  return { save, mutation, confirmation: roomLock.dialog }
}
