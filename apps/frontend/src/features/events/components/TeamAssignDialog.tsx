import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"

import type { AssignmentRoom, AssignmentTeamMember } from "@/features/events/api/room-assignments"
import { AssignmentRoomChoices } from "@/features/events/components/AssignmentRoomChoices"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"
import { useTeamBedAssignment } from "@/features/events/hooks/useTeamBedAssignment"

/**
 * Puts a member of the organizing team into a room, or moves them. A room without a free bed is
 * refused until the organizer confirms the warning; nobody else is moved.
 */
// Figma: Rozřazování · Organizační tým · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28320-10571 (mobile 28320-11497)
// The team frame includes the Assign action. The room picker uses the participant dialog as its reference:
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-242684 (mobile 28339-242958)
export function TeamAssignDialog({
  eventId,
  termId,
  member,
  currentRoomId,
  overCapacity,
  rooms,
  onClose,
}: {
  eventId: string
  termId: string
  member: AssignmentTeamMember
  currentRoomId: string | null
  overCapacity?: { roomId: string; confirmedRoomIds: string[] }
  rooms: AssignmentRoom[]
  onClose: () => void
}) {
  const { t } = useTranslation("events")
  const { genderLabel } = useAssignmentLabels()
  const {
    selectedId,
    select,
    submit,
    isMove,
    isConfirmationNeeded,
    canSubmit,
    isPending,
    error,
    confirmationDialog,
  } = useTeamBedAssignment({ eventId, termId, member, currentRoomId, overCapacity, rooms, onClose })
  if (confirmationDialog) return confirmationDialog
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 overflow-hidden bg-card p-4 sm:max-w-160 sm:p-6">
        <DialogTitle className="pr-10">
          {t(isMove ? "roomAssignments.teamMoveTitle" : "roomAssignments.teamAssignTitle")}
        </DialogTitle>
        <DialogDescription className="text-base">
          {t("roomAssignments.teamDescription", { name: member.name })}
        </DialogDescription>
        <div className="flex flex-col gap-0.5 rounded-lg border border-border px-3 py-2.5">
          <span className="text-sm font-medium break-words">{member.name}</span>
          <span className="text-sm text-muted-foreground">
            {genderLabel(member.gender)} · {member.function}
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <AssignmentRoomChoices
            rooms={rooms}
            gender={member.gender}
            currentRoomId={currentRoomId}
            selectedRoomId={selectedId}
            isMove={isMove}
            isDisabled={isPending}
            onSelect={select}
          />
        </div>
        {isConfirmationNeeded ? (
          <p
            role="alert"
            className="rounded-lg border border-status-warning bg-status-warning-bg px-3 py-2 text-sm"
          >
            {t("roomAssignments.teamOverCapacity")}
          </p>
        ) : error ? (
          <ErrorState
            title={t("roomAssignments.loadFailed")}
            error={error}
          />
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onClose}
          >
            {t("roomAssignments.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!canSubmit}
            onClick={submit}
          >
            {isConfirmationNeeded ? t("roomAssignments.teamConfirm") : t("roomAssignments.assign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
