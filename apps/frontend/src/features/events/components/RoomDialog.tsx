import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatDateRange } from "@/lib/date"

import type { Room, TermRooms } from "@/features/events/api/rooms"
import { BulkRoomsForm } from "@/features/events/components/BulkRoomsForm"
import { SingleRoomForm } from "@/features/events/components/SingleRoomForm"

// Room of one term; the form is the one of the earlier iteration, only the term is new.
// Figma (Design system v2): US-145 / Přidat individuální pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-3908 (mobile 24910-4362), Změnit příznak po vyhodnocení · 24910-4737
// Figma (Design system v2): Přidat pokoj · Jeden pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-27894 (360 px: 28222-28179)
// Figma (Design system v2): Přidat pokoj · Více pokojů najednou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-28378 (360 px: 28222-28671)
export function RoomDialog({
  term,
  room,
  onClose,
  onCloseAutoFocus,
  onSaved,
  onDelete,
}: {
  term: TermRooms
  room?: Room
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
  onSaved: (addedName?: string) => Promise<void>
  onDelete: (room: Room) => void
}) {
  const { t } = useTranslation("events")
  const methodId = useId()
  const [method, setMethod] = useState("single")
  const [isPending, setIsPending] = useState(false)
  const isBulk = !room && method === "bulk"
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="max-h-[90dvh] overflow-y-auto bg-card sm:max-w-160"
        closeButtonDisabled={isPending}
      >
        {room && (
          <p className="text-xs font-medium text-muted-foreground uppercase">
            {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
          </p>
        )}
        <div className="flex items-center justify-between gap-4 pr-8">
          <DialogTitle>{t(room ? "rooms.edit" : "rooms.add")}</DialogTitle>
        </div>
        <DialogDescription className="text-base">
          {t(
            term.roomMode === "GENDERED" ? "rooms.genderedDescription" : "rooms.sharedDescription",
          )}
        </DialogDescription>
        {room ? null : (
          <fieldset
            className="flex flex-col gap-3"
            disabled={isPending}
          >
            <legend className="mb-3 text-sm font-medium">{t("rooms.addMethod.label")}</legend>
            <RadioGroup
              value={method}
              onValueChange={setMethod}
              disabled={isPending}
            >
              {(["single", "bulk"] as const).map((value) => (
                <div
                  key={value}
                  className="flex items-center gap-3"
                >
                  <RadioGroupItem
                    id={`${methodId}-${value}`}
                    value={value}
                  />
                  <Label
                    className="text-base font-normal"
                    htmlFor={`${methodId}-${value}`}
                  >
                    {t(`rooms.addMethod.${value}`)}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </fieldset>
        )}
        {isBulk ? (
          <BulkRoomsForm
            term={term}
            onClose={onClose}
            onSaved={onSaved}
            onPendingChange={setIsPending}
          />
        ) : null}
        <div hidden={isBulk}>
          <SingleRoomForm
            term={term}
            room={room}
            onClose={onClose}
            onSaved={onSaved}
            onDelete={onDelete}
            onPendingChange={setIsPending}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
