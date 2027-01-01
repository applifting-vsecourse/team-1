import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { AssignmentRoom, RoomWarning } from "@/features/events/api/room-assignments"
import { useWarningText } from "@/features/events/components/RoomWarningStrip/hooks/useWarningText"

// Under the row of a room, one line per warning: what is wrong and a clear way to confirm it
// knowingly. Warnings are information only, they block nothing.
// Improved over the frame after review: icon tile, filled confirm button.
export function RoomWarningStrip({
  room,
  warning,
  onAcknowledge,
}: {
  room: AssignmentRoom
  warning: RoomWarning
  onAcknowledge?: (warning: RoomWarning, room: AssignmentRoom) => void
}) {
  const { t } = useTranslation("events")
  const warningText = useWarningText()
  // A confirmed warning has no strip, only the mark in the header of the room (RoomWarningMark).
  if (warning.acknowledged) return null
  return (
    <div className="flex flex-col gap-3 border-t border-status-warning/40 bg-status-warning-bg px-3 py-2.5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-status-warning/15 text-status-warning">
          <AlertTriangle
            className="size-4"
            aria-hidden
          />
        </span>
        <p className="min-w-0 flex-1 text-sm font-medium break-words">
          {warningText(warning, room)}
        </p>
      </div>
      {onAcknowledge ? (
        <Button
          type="button"
          size="sm"
          className="w-full bg-status-warning text-status-warning-bg hover:bg-status-warning/90 sm:w-auto"
          onClick={() => onAcknowledge(warning, room)}
        >
          {t("roomWarnings.acknowledge")}
        </Button>
      ) : null}
    </div>
  )
}
