import { useState, type Ref } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  saveRoomProposal,
  type RoomAssignments,
  type RoomProposal,
} from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/components/room-assignment-labels"
import {
  changedPlacements,
  movableBeds,
  unfulfilledWishes,
  type RoomDraft,
} from "@/features/events/components/room-proposal"
import {
  ConfirmProposalDialog,
  EditProposalDialog,
} from "@/features/events/components/RoomProposalDialogs"
import { RoomProposalDraftView } from "@/features/events/components/RoomProposalDraftView"

export function RoomProposalDraft({
  data,
  draft,
  onDraftChange,
  attachDraftHeading,
}: {
  data: RoomAssignments
  draft: RoomDraft
  onDraftChange: (draft: RoomDraft | null) => void
  attachDraftHeading: Ref<HTMLHeadingElement>
}) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  const [editing, setEditing] = useState<string | null>(null)
  const [dialog, setDialog] = useState<"save" | "discard" | null>(null)
  const save = useMutation({
    mutationFn: (input: { placements: RoomProposal["placements"]; confirmPublished: boolean }) =>
      saveRoomProposal(data.eventId, data.termId, input.placements, input.confirmPublished),
  })
  const unfulfilled = unfulfilledWishes(data.rooms, draft).length
  const people = [...data.unassigned, ...data.rooms.flatMap((room) => room.participants)]
  const editedPerson = people.find((person) => person.applicationTermId === editing)
  const placements = changedPlacements(draft)
  const moves = placements.filter((placement) => placement.previousRoomId).length
  const newAssignments = placements.length - moves
  const hasPublicationConflict =
    apiErrorCode(save.error) === "ROOM_PROPOSAL_PUBLISHED_CONFIRMATION_REQUIRED"
  const isPublished = data.roomsPublished === true || hasPublicationConflict
  const confirmSave = async () => {
    try {
      await save.mutateAsync({ placements, confirmPublished: isPublished })
    } catch {
      return
    }
    await client.invalidateQueries({ queryKey: eventKeys.detail(data.eventId) })
    notify.success(
      t("roomProposal.savedTitle"),
      [
        newAssignments > 0 ? t("roomProposal.savedAssigned", { count: newAssignments }) : null,
        moves > 0 ? t("roomProposal.savedMoves", { count: moves }) : null,
        draft.unplaced.length > 0
          ? t("roomProposal.savedNoBed", { count: draft.unplaced.length })
          : null,
      ]
        .filter(Boolean)
        .join(" "),
    )
    setDialog(null)
    onDraftChange(null)
  }
  return (
    <div className="flex flex-col gap-6 print:hidden">
      <RoomProposalDraftView
        data={data}
        draft={draft}
        headingRef={attachDraftHeading}
        onEdit={setEditing}
        onSave={() => {
          save.reset()
          setDialog("save")
        }}
        onDiscard={() => setDialog("discard")}
      />
      {editedPerson ? (
        <EditProposalDialog
          key={editedPerson.applicationTermId}
          name={participantName(editedPerson)}
          beds={movableBeds(data.rooms, draft, editedPerson)}
          onClose={() => setEditing(null)}
          onApply={(roomId) => {
            onDraftChange({
              ...draft,
              placements: { ...draft.placements, [editedPerson.applicationTermId]: roomId },
            })
            setEditing(null)
          }}
        />
      ) : null}
      {dialog === "save" ? (
        <ConfirmProposalDialog
          summary={{
            assigned: newAssignments,
            moves,
            unplaced: draft.unplaced.length,
            wishes: unfulfilled,
          }}
          isPending={save.isPending}
          isPublished={isPublished}
          error={hasPublicationConflict ? null : save.error}
          onClose={() => setDialog(null)}
          onConfirm={() => void confirmSave()}
        />
      ) : null}
      {dialog === "discard" ? (
        <ConfirmProposalDialog
          onClose={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null)
            onDraftChange(null)
          }}
        />
      ) : null}
    </div>
  )
}
