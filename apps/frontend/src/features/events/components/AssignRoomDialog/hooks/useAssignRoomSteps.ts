import { useState } from "react"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { ExtraBedRequest } from "@/features/events/components/ExtraBedConfirmDialog/ExtraBedConfirmDialog"
import { useAssignRoomDialog, type AssignTarget } from "@/features/events/hooks/useAssignRoomDialog"
import type { RoomSelectionResult } from "@/features/events/hooks/useSaveRoomSelection"

export type AssignRoomDialogProps = {
  eventId: string
  term: { termId: string; startsOn: string; endsOn: string }
  rooms: AssignmentRoom[]
  target: AssignTarget
  onClose: () => void
  onDone: (result: RoomSelectionResult) => void
  onNeedsExtraBed: (request: ExtraBedRequest) => void
}

export function useAssignRoomSteps({
  eventId,
  term,
  rooms,
  target,
  onClose,
  onDone,
  onNeedsExtraBed,
}: AssignRoomDialogProps) {
  const selection = useAssignRoomDialog({
    eventId,
    termId: term.termId,
    rooms,
    target,
    onDone: (result) => {
      onDone(result)
      onClose()
    },
  })
  const { isMove, selected, current, options, mutation } = selection
  const isPending = mutation.isPending
  const isLoadingOptions = isMove && !options.data
  const [isChoosingTerms, setChoosingTerms] = useState(false)
  const hasSteps = isMove && selection.alsoInTerms.length > 0
  const isRoomStep = hasSteps && !isChoosingTerms
  const submit = () => {
    if (isPending || !selected || isLoadingOptions) return
    if (isRoomStep) {
      setChoosingTerms(true)
      return
    }
    if (selection.isSelectedFull || selection.isExtraBedNeeded) {
      onNeedsExtraBed({
        applicationTermId: target.applicationTermId,
        name: target.name,
        isMove,
        room: selected,
        sourceRoom: current,
        moveSourceRoomId: target.currentRoomId ?? undefined,
        alsoInTerms: selection.alsoInTerms,
        checkedTermIds:
          selection.isSelectedFull && !isMove
            ? undefined
            : selection.checked.map(({ other }) => other.termId),
        isLockConfirmed: target.isLockConfirmed,
      })
      onClose()
      return
    }
    selection.save()
  }
  return {
    selection,
    isPending,
    isLoadingOptions,
    isRoomStep,
    isChoosingTerms,
    hasSteps,
    submit,
    onBack: isChoosingTerms ? () => setChoosingTerms(false) : undefined,
  }
}
export type AssignmentSteps = ReturnType<typeof useAssignRoomSteps>
