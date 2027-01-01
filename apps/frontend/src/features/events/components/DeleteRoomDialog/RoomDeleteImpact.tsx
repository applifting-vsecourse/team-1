import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { DialogTitle } from "@/components/ui/dialog"
import { formatDateRange } from "@/lib/date"

import type { Room, TermRooms } from "@/features/events/api/rooms"

/** The question before deleting an empty room, and what it does to the capacity of the term. */
export function RoomDeleteImpact({
  term,
  room,
  capacityImpact,
}: {
  term: TermRooms
  room: Room
  capacityImpact: string
}) {
  const { t } = useTranslation("events")
  const occupiedBy = room.occupiedBy ?? { FEMALE: 0, MALE: 0 }
  const occupied = occupiedBy.FEMALE + occupiedBy.MALE
  return (
    <>
      <p className="text-xs font-medium text-muted-foreground uppercase">
        {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
      </p>
      <div className="flex items-center justify-between gap-4 pr-8">
        <DialogTitle>{t("rooms.deleteTitle", { name: room.name })}</DialogTitle>
      </div>
      {/* An empty individual room changes no capacity, so there is nothing to warn about. */}
      {!room.individual || occupied > 0 ? (
        <Alert className="border-status-warning bg-status-warning-bg p-6">
          <AlertTitle className="line-clamp-none text-lg text-status-warning">
            {room.individual
              ? t("rooms.deleteIndividualImpact", {
                  femaleBefore: term.capacity.FEMALE,
                  femaleAfter: term.capacity.FEMALE - occupiedBy.FEMALE,
                  maleBefore: term.capacity.MALE,
                  maleAfter: term.capacity.MALE - occupiedBy.MALE,
                })
              : capacityImpact}
          </AlertTitle>
          {room.individual ? (
            // Its beds count into the capacity only while occupied.
            <AlertDescription>
              {t("rooms.deleteIndividualHint", { count: occupied })}
            </AlertDescription>
          ) : null}
        </Alert>
      ) : null}
    </>
  )
}
