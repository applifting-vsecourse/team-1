import { useState, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  assignRoom,
  unassignRoom,
  type AssignmentParticipant,
  type AssignmentRoom,
  type RoomWarning,
  type UnassignedParticipant,
} from "@/features/events/api/room-assignments"
import { AcknowledgeWarningDialog } from "@/features/events/components/AcknowledgeWarningDialog"
import { AssignRoomDialog } from "@/features/events/components/AssignRoomDialog/AssignRoomDialog"
import {
  ExtraBedConfirmDialog,
  type ExtraBedRequest,
} from "@/features/events/components/ExtraBedConfirmDialog"
import {
  participantName,
  useAssignmentLabels,
} from "@/features/events/components/room-assignment-labels"
import { TeamAssignDialog } from "@/features/events/components/TeamAssignDialog"
import { type AssignTarget } from "@/features/events/hooks/useAssignRoomDialog"
import { useRoomAssignmentLock } from "@/features/events/hooks/useRoomAssignmentLock"
import { useRoomLockConfirmation } from "@/features/events/hooks/useRoomLockConfirmation"
import { useTeamRoomActions } from "@/features/events/hooks/useTeamRoomActions"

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
  const [dialog, setDialog] = useState<{ target: AssignTarget } | null>(null)
  const [extraBed, setExtraBed] = useState<ExtraBedRequest | null>(null)
  const [acknowledging, setAcknowledging] = useState<{
    warning: RoomWarning
    room: AssignmentRoom
  } | null>(null)

  // An assignment can change the capacity (beds of an individual room count by occupancy),
  // so the rooms, the capacity and the occupancy of the event are stale as well.
  const refresh = () => client.invalidateQueries({ queryKey: eventKeys.detail(term.eventId) })
  const roomLock = useRoomLockConfirmation()
  const assign = useMutation({
    mutationFn: (input: {
      applicationTermId: string
      roomId: string
      isLockConfirmed?: boolean
      confirmedRoomIds: string[]
    }) => {
      const args = [term.eventId, term.termId, input.applicationTermId, input.roomId] as const
      if (input.confirmedRoomIds.length) {
        return assignRoom(...args, [], false, input.isLockConfirmed, input.confirmedRoomIds)
      }
      return input.isLockConfirmed ? assignRoom(...args, [], false, true) : assignRoom(...args)
    },
  })
  const unassign = useMutation({
    mutationFn: ({
      id,
      isLockConfirmed,
      confirmedRoomIds,
    }: {
      id: string
      isLockConfirmed: boolean
      confirmedRoomIds: string[]
    }) => {
      const args = [term.eventId, term.termId, id] as const
      if (confirmedRoomIds.length) return unassignRoom(...args, isLockConfirmed, confirmedRoomIds)
      return isLockConfirmed ? unassignRoom(...args, true) : unassignRoom(...args)
    },
  })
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
      setDialog({ target: { ...target, isLockConfirmed } })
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

  const dialogs = (rooms: AssignmentRoom[]): ReactNode => (
    <>
      {team ? (
        <TeamAssignDialog
          key={team.member.teamMemberTermId}
          eventId={term.eventId}
          termId={term.termId}
          {...team}
          rooms={rooms}
          onClose={closeTeam}
        />
      ) : null}
      {lockConfirmation}
      {roomLock.dialog}
      {dialog ? (
        <AssignRoomDialog
          key={dialog.target.applicationTermId}
          eventId={term.eventId}
          term={term}
          rooms={rooms}
          target={dialog.target}
          onClose={() => setDialog(null)}
          onNeedsExtraBed={setExtraBed}
          onDone={({ room, isMoved, termCount }) =>
            confirmPlacement(room, dialog.target.name, isMoved, termCount)
          }
        />
      ) : null}
      {extraBed ? (
        <ExtraBedConfirmDialog
          key={extraBed.applicationTermId}
          eventId={term.eventId}
          term={term}
          request={extraBed}
          onClose={() => setExtraBed(null)}
          onDone={({ room, isMoved, termCount }) =>
            confirmPlacement(room, extraBed.name, isMoved, termCount)
          }
        />
      ) : null}
      {acknowledging ? (
        <AcknowledgeWarningDialog
          eventId={term.eventId}
          termId={term.termId}
          warning={acknowledging.warning}
          room={acknowledging.room}
          onClose={() => setAcknowledging(null)}
          onDone={async () => {
            await refresh()
            notify.success(t("acknowledgeDialog.done"))
          }}
        />
      ) : null}
    </>
  )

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
    dialogs,
  }
}
