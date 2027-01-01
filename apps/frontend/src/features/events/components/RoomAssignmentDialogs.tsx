import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { AssignRoomDialog } from "@/features/events/components/AssignRoomDialog/AssignRoomDialog"
import type { useRoomAssignmentActions } from "@/features/events/hooks/useRoomAssignmentActions"

import { AcknowledgeWarningDialog } from "./AcknowledgeWarningDialog"
import { ExtraBedConfirmDialog } from "./ExtraBedConfirmDialog/ExtraBedConfirmDialog"
import { TeamAssignDialog } from "./TeamAssignDialog"

/** The dialogs the room assignment actions open, the same in both views of the accommodation. */
export function RoomAssignmentDialogs({
  term,
  rooms,
  actions,
}: {
  term: { eventId: string; termId: string; startsOn: string; endsOn: string }
  rooms: AssignmentRoom[]
  actions: ReturnType<typeof useRoomAssignmentActions>
}) {
  const { t } = useTranslation("events")
  const {
    team,
    assigning,
    extraBed,
    acknowledging,
    lockConfirmation,
    roomLockConfirmation,
    close,
  } = actions.dialogs
  return (
    <>
      {team ? (
        <TeamAssignDialog
          key={team.member.teamMemberTermId}
          eventId={term.eventId}
          termId={term.termId}
          {...team}
          rooms={rooms}
          onClose={close.team}
        />
      ) : null}
      {lockConfirmation}
      {roomLockConfirmation}
      {assigning ? (
        <AssignRoomDialog
          key={assigning.applicationTermId}
          eventId={term.eventId}
          term={term}
          rooms={rooms}
          target={assigning}
          onClose={close.assigning}
          onNeedsExtraBed={actions.openExtraBed}
          onDone={({ room, isMoved, termCount }) =>
            actions.confirmPlacement(room, assigning.name, isMoved, termCount)
          }
        />
      ) : null}
      {extraBed ? (
        <ExtraBedConfirmDialog
          key={extraBed.applicationTermId}
          eventId={term.eventId}
          term={term}
          request={extraBed}
          onClose={close.extraBed}
          onDone={({ room, isMoved, termCount }) =>
            actions.confirmPlacement(room, extraBed.name, isMoved, termCount)
          }
        />
      ) : null}
      {acknowledging ? (
        <AcknowledgeWarningDialog
          eventId={term.eventId}
          termId={term.termId}
          warning={acknowledging.warning}
          room={acknowledging.room}
          onClose={close.acknowledging}
          onDone={async () => {
            await actions.refresh()
            notify.success(t("acknowledgeDialog.done"))
          }}
        />
      ) : null}
    </>
  )
}
