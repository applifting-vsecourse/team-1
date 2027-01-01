import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import {
  setRoomAssignmentLock,
  type AssignmentParticipant,
  type AssignmentRoom,
} from "@/features/events/api/room-assignments"
import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"
import { participantName } from "@/features/events/lib/room-assignment-labels"

import { useAssignmentLabels } from "./useAssignmentLabels"

// Figma: Odemknout přiřazení? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28063-23099 (mobile 28063-23539)
export function useRoomAssignmentLock(
  term: { eventId: string; termId: string },
  refresh: () => Promise<void>,
  notifyFailure: (error: Error) => void,
) {
  const { t } = useTranslation("events")
  const { roomTitle } = useAssignmentLabels()
  const [confirmation, setConfirmation] = useState<{
    kind: "move" | "remove" | "unlock"
    name: string
    action: () => void
  } | null>(null)
  const lock = useMutation({
    mutationFn: ({ id, roomId, isLocked }: { id: string; roomId: string; isLocked: boolean }) =>
      setRoomAssignmentLock(term.eventId, term.termId, id, roomId, isLocked),
  })
  const confirmManualChange = (
    participant: Pick<AssignmentParticipant, "isLocked" | "firstName" | "lastName"> | undefined,
    kind: "move" | "remove",
    action: (isLockConfirmed: boolean) => void,
  ) => {
    if (!participant?.isLocked) {
      action(false)
      return
    }
    setConfirmation({ kind, name: participantName(participant), action: () => action(true) })
  }
  const toggleLock = (participant: AssignmentParticipant, room: AssignmentRoom) => {
    const action = () =>
      lock.mutate(
        { id: participant.applicationTermId, roomId: room.id, isLocked: !participant.isLocked },
        { onSuccess: () => void refresh(), onError: notifyFailure },
      )
    if (participant.isLocked) {
      setConfirmation({
        kind: "unlock",
        name: `${participantName(participant)} · ${roomTitle(room)}`,
        action,
      })
    } else {
      action()
    }
  }
  return {
    toggleLock,
    confirmManualChange,
    lockConfirmation: confirmation ? (
      <RoomAssignmentConfirmation
        title={t(`roomAssignmentLock.${confirmation.kind}Title`)}
        description={t(`roomAssignmentLock.${confirmation.kind}Description`, {
          name: confirmation.name,
        })}
        action={t(`roomAssignmentLock.${confirmation.kind}Confirm`)}
        onClose={() => setConfirmation(null)}
        onConfirm={() => {
          setConfirmation(null)
          confirmation.action()
        }}
      />
    ) : null,
  }
}
