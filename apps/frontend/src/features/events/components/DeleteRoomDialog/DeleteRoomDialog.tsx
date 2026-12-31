import { useMutation, useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog"
import { apiErrorCode } from "@/lib/api-client"

import { roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import { deleteRoom, type Room, type TermRooms } from "@/features/events/api/rooms"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"

import { LockedRoomDeleteDialog } from "./LockedRoomDeleteDialog"
import { OccupiedRoomNotice } from "./OccupiedRoomNotice"
import { RoomDeleteImpact } from "./RoomDeleteImpact"

// Figma: Obsazený pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=22592-87503 (mobile 22592-87651)
export function DeleteRoomDialog({
  term,
  room,
  onClose,
  onCloseAutoFocus,
  onSaved,
}: {
  term: TermRooms
  room: Room
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
  onSaved: () => Promise<void>
}) {
  const { t } = useTranslation(["events", "errors"])
  const mutation = useMutation({
    mutationFn: (isLockConfirmed: boolean) =>
      isLockConfirmed
        ? deleteRoom(term.eventId, term.termId, room.id, true)
        : deleteRoom(term.eventId, term.termId, room.id),
    onSuccess: async () => {
      await onSaved()
      onClose()
    },
  })
  const { data: assignments } = useQuery(roomAssignmentsQueryOptions(term.eventId, term.termId))
  const assignment = assignments?.rooms.find((candidate) => candidate.id === room.id)
  const isOccupied =
    (assignment !== undefined && occupiedBeds(assignment) > 0) ||
    apiErrorCode(mutation.error) === "ROOM_HAS_ASSIGNMENTS"
  const confirmed =
    assignments &&
    [
      ...assignments.unassigned,
      ...assignments.rooms.flatMap((candidate) => candidate.participants),
    ].filter((person) => person.status === "CONFIRMED").length
  const before =
    term.roomMode === "GENDERED" && room.gender ? term.capacity[room.gender] : term.capacity.total
  const capacityImpact = t(
    term.roomMode === "SHARED"
      ? "rooms.deleteImpact"
      : room.gender === "FEMALE"
        ? "rooms.deleteFemaleImpact"
        : "rooms.deleteMaleImpact",
    { before, after: before - room.beds },
  )
  const errorCode = apiErrorCode(mutation.error)
  if ((room.isLocked === true || errorCode === "ROOM_LOCKED") && !isOccupied) {
    return (
      <LockedRoomDeleteDialog
        name={room.name}
        capacityImpact={room.individual ? undefined : capacityImpact}
        isPending={mutation.isPending}
        error={errorCode === "ROOM_LOCKED" ? null : mutation.error}
        onClose={onClose}
        onConfirm={() => mutation.mutate(true)}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    )
  }
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className={
          isOccupied
            ? "max-h-[95dvh] overflow-y-auto bg-card p-4 sm:max-w-160 sm:p-6"
            : "bg-card sm:max-w-170"
        }
      >
        {isOccupied ? (
          <OccupiedRoomNotice
            term={term}
            room={room}
            confirmed={confirmed}
          />
        ) : (
          <RoomDeleteImpact
            term={term}
            room={room}
            capacityImpact={capacityImpact}
          />
        )}
        {mutation.isError && !isOccupied ? (
          <ErrorState
            title={t("rooms.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        <DialogFooter className={isOccupied ? "flex-row justify-end gap-4" : "gap-4"}>
          <DialogClose asChild>
            <Button
              variant="outline"
              size="lg"
              disabled={mutation.isPending}
            >
              {t(isOccupied ? "roomAssignments.cancel" : "rooms.keep")}
            </Button>
          </DialogClose>
          <PendingButton
            isPending={mutation.isPending}
            variant="destructive"
            size="lg"
            disabled={mutation.isPending || isOccupied}
            onClick={() => mutation.mutate(false)}
          >
            {t(isOccupied ? "rooms.deleteAction" : "rooms.delete")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
