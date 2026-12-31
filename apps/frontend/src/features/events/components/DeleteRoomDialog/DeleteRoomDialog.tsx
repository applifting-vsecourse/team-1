import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog"

import type { Room, TermRooms } from "@/features/events/api/rooms"
import { useDeleteRoom } from "@/features/events/components/DeleteRoomDialog/hooks/useDeleteRoom"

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
  const { mutation, errorCode, isOccupied, confirmed, capacityImpact } = useDeleteRoom({
    term,
    room,
    onSaved,
    onDeleted: onClose,
  })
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
