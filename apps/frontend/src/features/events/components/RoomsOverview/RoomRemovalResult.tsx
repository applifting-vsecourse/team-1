import { TriangleAlert, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import type { RemovedRooms } from "@/features/events/api/rooms"

// Figma (Design system v2): výsledek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-82523 (360 px: 28404-83034)

export function RoomRemovalResult({
  result,
  onClose,
}: {
  result: RemovedRooms
  onClose: () => void
}) {
  const { t } = useTranslation(["events", "common"])
  const occupied = result.skipped.filter((room) => room.reason === "OCCUPIED")
  const locked = result.skipped.filter((room) => room.reason === "LOCKED")
  return (
    <Alert
      variant="warning"
      className="border-status-warning/30 pr-16 print:hidden"
    >
      <TriangleAlert aria-hidden />
      <AlertTitle>
        {t("rooms.bulkRemove.deleted", { count: result.deletedCount })}
        {" ("}
        {t("roomWarnings.beds", { count: result.deletedBeds })}
        {"). "}
        {t("rooms.bulkRemove.skipped", {
          count: result.skipped.length,
          names: result.skipped.map((room) => room.name).join(", "),
        })}
      </AlertTitle>
      <AlertDescription>
        {occupied.length > 0 ? <p>{t("rooms.bulkRemove.occupiedResult")}</p> : null}
        {locked.length > 0 ? <p>{t("rooms.bulkRemove.lockedResult")}</p> : null}
      </AlertDescription>
      <Button
        size="icon-lg"
        variant="ghost"
        className="absolute top-2 right-2"
        aria-label={t("close", { ns: "common" })}
        onClick={onClose}
      >
        <X aria-hidden />
      </Button>
    </Alert>
  )
}
