import { useRef } from "react"
import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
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

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"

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
  const keepRooms = useRef<HTMLButtonElement>(null)
  const { t } = useTranslation("events")
  const { roomGenderLabel } = useAssignmentLabels()
  const label = { count: rooms.length }
  const totalBeds = rooms.reduce((sum, room) => sum + room.beds, 0)
  const groups =
    term.roomMode === "GENDERED"
      ? (["FEMALE", "MALE"] as const).map((gender) => ({
          name: roomGenderLabel(gender),
          rooms: rooms.filter((room) => !room.individual && room.gender === gender),
        }))
      : []
  const individual = rooms.filter((room) => room.individual)
  if (individual.length > 0) groups.push({ name: t("rooms.individual"), rooms: individual })
  const breakdown = groups
    .map(({ name, rooms }) =>
      t("rooms.bulkRemove.breakdownRow", {
        name,
        rooms: t("rooms.bulkRemove.roomCount", { count: rooms.length }),
        beds: t("roomWarnings.beds", { count: rooms.reduce((sum, room) => sum + room.beds, 0) }),
      }),
    )
    .join("\n")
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
        onOpenAutoFocus={(event) => {
          if (!keepRooms.current) return
          event.preventDefault()
          keepRooms.current.focus()
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="flex min-h-control items-center">
          {t("rooms.bulkRemove.title", label)}
        </DialogTitle>
        <dl className="grid gap-2 rounded-lg bg-wash p-4 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">{t("roomOverview.rooms")}</dt>
            <dd className="font-semibold">{rooms.length}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="flex items-center gap-1 text-muted-foreground">
              {t("roomOverview.beds")}
              {breakdown && (
                <TouchHelpTooltip
                  label={t("rooms.bulkRemove.breakdown")}
                  icon={<Info aria-hidden />}
                  text={breakdown}
                  className="-my-1.5"
                  contentClassName="w-auto whitespace-pre-line"
                />
              )}
            </dt>
            <dd className="font-semibold">{totalBeds}</dd>
          </div>
        </dl>
        <DialogDescription>{t("rooms.bulkRemove.occupiedImpact")}</DialogDescription>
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
              ref={keepRooms}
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
