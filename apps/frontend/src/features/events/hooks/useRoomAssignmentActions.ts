import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import type {
  AssignmentParticipant,
  AssignmentRoom,
  RoomWarning,
  UnassignedParticipant,
} from "@/features/events/api/room-assignments"
import type { ExtraBedRequest } from "@/features/events/components/ExtraBedConfirmDialog/ExtraBedConfirmDialog"
import { participantName } from "@/features/events/lib/room-assignment-labels"

import { useAssignmentLabels } from "./useAssignmentLabels"
import type { AssignTarget } from "./useAssignRoomDialog"
import { useRoomAssignmentLock } from "./useRoomAssignmentLock"
import { useRoomAssignmentMutations } from "./useRoomAssignmentMutations"
import { useRoomLockConfirmation } from "./useRoomLockConfirmation"
import { useTeamRoomActions } from "./useTeamRoomActions"

type Term = { eventId: string; termId: string; startsOn: string; endsOn: string }

/**
 * Everything that changes who sleeps where, shared by the two views of the accommodation
 * (Rozřazování and Pokoje): the dialogs for assigning, moving, an extra bed and confirming a
 * warning, the mutations and the invalidation that refreshes both views at once.
 */
export function useRoomAssignmentActions(
  term: Term,
  /** Called after a person is placed in a room, e.g. to highlight the room in the assignment. */
  onPlaced?: (room: AssignmentRoom) => void,
) {
  const { t } = useTranslation("events")
  const { roomTitle } = useAssignmentLabels()
  const client = useQueryClient()
  const [assigning, setAssigning] = useState<AssignTarget | null>(null)
  const [extraBed, setExtraBed] = useState<ExtraBedRequest | null>(null)
  const [acknowledging, setAcknowledging] = useState<{
    warning: RoomWarning
    room: AssignmentRoom
  } | null>(null)

  // An assignment can change the capacity (beds of an individual room count by occupancy),
  // so the rooms, the capacity and the occupancy of the event are stale as well.
  const refresh = () => client.invalidateQueries({ queryKey: eventKeys.detail(term.eventId) })
  const roomLock = useRoomLockConfirmation()
  const { assign, unassign } = useRoomAssignmentMutations(term)
  /** The toast and the refresh after a person was placed or moved; the same in both views. */
  // Figma: Rozřazování · výsledek přesunu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-244388 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-244560
  const confirmPlacement = (room: AssignmentRoom, name: string, isMove: boolean, termCount = 1) => {
    onPlaced?.(room)
    notify.success(
      t(isMove ? "roomAssignments.moved" : "roomAssignments.assigned"),
      isMove && termCount > 1
        ? t("roomAssignments.movedDescription", { name, room: room.name, count: termCount })
        : t("roomAssignments.assignedDescription", { name, room: roomTitle(room) }),
    )
    void refresh()
  }
  const notifyFailure = (error: Error) => notify.error(t("roomAssignments.failed"), error.message)

  const { toggleLock, confirmManualChange, lockConfirmation } = useRoomAssignmentLock(
    term,
    refresh,
    notifyFailure,
  )

  const toTarget = (
    participant: AssignmentParticipant | UnassignedParticipant,
    currentRoomId: string | null,
  ): AssignTarget => ({
    applicationTermId: participant.applicationTermId,
    name: participantName(participant),
    gender: participant.gender,
    status: participant.status,
    currentRoomId,
    alsoInTerms: "alsoInTerms" in participant ? participant.alsoInTerms : [],
  })
  /** Opens the dialog to assign (no current room) or to move a participant. */
  const openAssign = (
    participant: AssignmentParticipant | UnassignedParticipant,
    currentRoomId: string | null,
  ) => {
    const target = toTarget(participant, currentRoomId)
    confirmManualChange(participant, "move", (isLockConfirmed) => {
      setAssigning({ ...target, isLockConfirmed })
    })
  }
  const removeFromRoom = (participant: AssignmentParticipant, room: AssignmentRoom) => {
    const name = participantName(participant)
    confirmManualChange(participant, "remove", (isLockConfirmed) => {
      roomLock.confirm({ rooms: [room], name, kind: "remove" }, (confirmedRoomIds) =>
        unassign.mutate(
          { id: participant.applicationTermId, isLockConfirmed, confirmedRoomIds },
          {
            onSuccess: () => {
              void refresh().then(() => notify.success(t("roomAssignments.removed"), name))
            },
            onError: notifyFailure,
          },
        ),
      )
    })
  }
  const { team, openTeam, changeTeamBed, closeTeam } = useTeamRoomActions({
    term,
    confirmRoomChange: roomLock.confirm,
    confirmPlacement,
    refresh,
    notifyFailure,
  })
  const acknowledge = (warning: RoomWarning, room: AssignmentRoom) =>
    setAcknowledging({ warning, room })

  return {
    assign,
    refresh,
    confirmPlacement,
    notifyFailure,
    openAssign,
    openTeam,
    changeTeamBed,
    openExtraBed: setExtraBed,
    removeFromRoom,
    toggleLock,
    confirmManualChange,
    confirmRoomChange: roomLock.confirm,
    acknowledge,
    /** What RoomAssignmentDialogs shows. */
    dialogs: {
      team,
      assigning,
      extraBed,
      acknowledging,
      lockConfirmation,
      roomLockConfirmation: roomLock.dialog,
      close: {
        team: closeTeam,
        assigning: () => setAssigning(null),
        extraBed: () => setExtraBed(null),
        acknowledging: () => setAcknowledging(null),
      },
    },
  }
}
