import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { termDatesLine } from "@/lib/term-label"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"

// Figma (Design system v2): Pokoje · potvrzení smazání · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-80199 (360 px: 28404-80494)
export function BulkRoomDeleteDialog({
  term,
  rooms,
  isPending,
  error,
  onConfirm,
  onClose,
  onCloseAutoFocus,
}: {
  term: TermRooms
  rooms: AssignmentRoom[]
  isPending: boolean
  error: Error | null
  onConfirm: () => void
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("events")
  const { roomGenderLabel } = useAssignmentLabels()
  const label = { count: rooms.length }
  const totalBeds = rooms.reduce((sum, room) => sum + room.beds, 0)
  const individual = rooms.filter((room) => room.individual)
  const capacityLoss = rooms
    .filter((room) => !room.individual)
    .reduce((sum, room) => sum + room.beds, 0)
  const locked = rooms.filter((room) => room.isLocked)
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="sm:max-w-140"
        closeButtonDisabled={isPending}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="flex min-h-control items-center">
          {t("rooms.bulkRemove.title", label)}
        </DialogTitle>
        <DialogDescription>
          {t("rooms.bulkRemove.description", {
            term: termDatesLine({ ...term, name: term.termName }),
          })}
        </DialogDescription>
        <dl className="grid gap-2 rounded-lg bg-wash p-4 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">{t("roomOverview.rooms")}</dt>
            <dd className="font-semibold">{rooms.length}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">{t("roomOverview.beds")}</dt>
            <dd className="font-semibold">{totalBeds}</dd>
          </div>
          {term.roomMode === "GENDERED" &&
            (["FEMALE", "MALE"] as const).map((gender) => {
              const group = rooms.filter((room) => !room.individual && room.gender === gender)
              return (
                <div
                  key={gender}
                  className="flex justify-between gap-2"
                >
                  <dt className="text-muted-foreground">{roomGenderLabel(gender)}</dt>
                  <dd className="text-right">
                    {t("rooms.bulkRemove.roomCount", { count: group.length })}
                    {" · "}
                    {t("roomWarnings.beds", {
                      count: group.reduce((sum, room) => sum + room.beds, 0),
                    })}
                  </dd>
                </div>
              )
            })}
          {individual.length > 0 && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">{t("rooms.individual")}</dt>
              <dd className="text-right">
                {t("rooms.bulkRemove.roomCount", { count: individual.length })}
                {" · "}
                {t("roomWarnings.beds", {
                  count: individual.reduce((sum, room) => sum + room.beds, 0),
                })}
              </dd>
            </div>
          )}
        </dl>
        <p className="border-t border-border pt-4 text-sm">
          {capacityLoss > 0 && <>{t("rooms.bulkRemove.impact", { count: capacityLoss })} </>}
          {t("rooms.bulkRemove.occupiedImpact")}
        </p>
        {locked.length > 0 ? (
          <Alert variant="warning">
            <p className="col-start-2">
              {t("rooms.bulkRemove.lockedConfirm", {
                names: locked.map((room) => room.name).join(", "),
              })}
            </p>
          </Alert>
        ) : null}
        {error ? (
          <ErrorState
            title={t("rooms.saveFailed")}
            error={error}
          />
        ) : null}
        <DialogFooter className="[&>button[data-size=lg]]:min-h-12">
          <DialogClose asChild>
            <Button
              variant="outline"
              size="lg"
              disabled={isPending}
            >
              {t("rooms.bulkRemove.keep")}
            </Button>
          </DialogClose>
          <PendingButton
            isPending={isPending}
            variant="destructive"
            size="lg"
            onClick={onConfirm}
          >
            {t("rooms.bulkRemove.confirm", label)}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
