import { useMutation, useQuery } from "@tanstack/react-query"
import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { apiErrorCode } from "@/lib/api-client"
import { formatDateRange } from "@/lib/date"

import { roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import { deleteRoom, type Room, type TermRooms } from "@/features/events/api/rooms"
import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"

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
    mutationFn: (confirmLocked: boolean) =>
      confirmLocked
        ? deleteRoom(term.eventId, term.termId, room.id, true)
        : deleteRoom(term.eventId, term.termId, room.id),
    onSuccess: async () => {
      await onSaved()
      onClose()
    },
  })
  const { data: assignments } = useQuery(roomAssignmentsQueryOptions(term.eventId, term.termId))
  const isOccupied =
    Boolean(
      assignments?.rooms.find((candidate) => candidate.id === room.id)?.participants.length,
    ) || apiErrorCode(mutation.error) === "ROOM_HAS_ASSIGNMENTS"
  const confirmed =
    assignments &&
    [
      ...assignments.unassigned,
      ...assignments.rooms.flatMap((candidate) => candidate.participants),
    ].filter((person) => person.status === "CONFIRMED").length
  const before =
    term.roomMode === "GENDERED" && room.gender ? term.capacity[room.gender] : term.capacity.total
  const occupiedBy = room.occupiedBy ?? { FEMALE: 0, MALE: 0 }
  const occupied = occupiedBy.FEMALE + occupiedBy.MALE
  const capacityImpact = t(
    term.roomMode === "SHARED"
      ? "rooms.deleteImpact"
      : room.gender === "FEMALE"
        ? "rooms.deleteFemaleImpact"
        : "rooms.deleteMaleImpact",
    { before, after: before - room.beds },
  )
  const isLocked = room.isLocked || apiErrorCode(mutation.error) === "ROOM_LOCKED"
  // Figma: Smazat zamčený pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-237334 (mobile 28331-237865)
  if (isLocked && !isOccupied) {
    return (
      <RoomAssignmentConfirmation
        isRoomLock
        isDestructive
        isPending={mutation.isPending}
        title={t("roomLock.title", { room: room.name })}
        description={
          <>
            {t("roomLock.deleteDescription", { room: room.name })}
            <br />
            {room.individual ? t("rooms.deleteIndividualEmpty") : capacityImpact}
          </>
        }
        action={t("rooms.delete")}
        cancelLabel={t("rooms.keep")}
        onClose={onClose}
        onConfirm={() => mutation.mutate(true)}
        onCloseAutoFocus={onCloseAutoFocus}
        error={
          mutation.isError && apiErrorCode(mutation.error) !== "ROOM_LOCKED" ? (
            <ErrorState
              title={t("rooms.saveFailed")}
              error={mutation.error}
            />
          ) : null
        }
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
          <>
            <DialogTitle className="text-2xl">{t("rooms.deleteConfirm")}</DialogTitle>
            <DialogDescription>
              {room.name} · {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
            </DialogDescription>
            <dl className="grid gap-4">
              <div className="grid gap-2">
                <dt className="text-sm text-muted-foreground">{t("rooms.deleteRoomCapacity")}</dt>
                <dd className="font-semibold">{t("roomWarnings.beds", { count: room.beds })}</dd>
              </div>
              {confirmed !== undefined && (
                <div className="grid gap-2">
                  <dt className="text-sm text-muted-foreground">{t("rooms.deleteAttendance")}</dt>
                  <dd className="font-semibold">{t("rooms.deletePeople", { count: confirmed })}</dd>
                </div>
              )}
            </dl>
            <Alert variant="destructive">
              <AlertTriangle aria-hidden />
              <AlertTitle>{t("rooms.deleteBlocked")}</AlertTitle>
              <AlertDescription>{t("errors:ROOM_HAS_ASSIGNMENTS")}</AlertDescription>
            </Alert>
          </>
        ) : (
          <>
            <p className="text-xs font-medium text-muted-foreground uppercase">
              {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
            </p>
            <div className="flex items-center justify-between gap-4 pr-8">
              <DialogTitle>{t("rooms.deleteTitle", { name: room.name })}</DialogTitle>
            </div>
            <Alert className="border-status-warning bg-status-warning-bg p-6">
              <AlertTitle className="line-clamp-none text-lg text-status-warning">
                {room.individual
                  ? occupied > 0
                    ? t("rooms.deleteIndividualImpact", {
                        femaleBefore: term.capacity.FEMALE,
                        femaleAfter: term.capacity.FEMALE - occupiedBy.FEMALE,
                        maleBefore: term.capacity.MALE,
                        maleAfter: term.capacity.MALE - occupiedBy.MALE,
                      })
                    : t("rooms.deleteIndividualEmpty")
                  : capacityImpact}
              </AlertTitle>
              {room.individual && occupied > 0 ? (
                // Its beds count into the capacity only while occupied.
                <AlertDescription>
                  {t("rooms.deleteIndividualHint", { count: occupied })}
                </AlertDescription>
              ) : null}
            </Alert>
          </>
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
