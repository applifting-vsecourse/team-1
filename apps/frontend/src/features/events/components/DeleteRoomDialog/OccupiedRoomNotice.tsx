import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatDateRange } from "@/lib/date"

import type { Room, TermRooms } from "@/features/events/api/rooms"

/** Why a room with people in it cannot be deleted. */
export function OccupiedRoomNotice({
  term,
  room,
  confirmed,
}: {
  term: TermRooms
  room: Room
  /** Confirmed people in the term; undefined until they are loaded. */
  confirmed: number | undefined
}) {
  const { t } = useTranslation(["events", "errors"])
  return (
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
  )
}
