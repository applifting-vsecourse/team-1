import { AlertTriangle, CheckCircle2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import type { RoomAssignments } from "@/features/events/api/room-assignments"

// Above the rooms: a small summary of the room rules: a quiet green line while none is broken, the
// warning bar with the count once one is. Before anyone is assigned there is nothing to check, so it says so.
// Improved over the frame after review: compact, no jump buttons.
export function RoomWarningsSummary({
  data,
  isSharedMode,
}: {
  data: Pick<RoomAssignments, "rooms" | "summary" | "warnings">
  isSharedMode: boolean
}) {
  const { t } = useTranslation("events")
  const { summary } = data
  const assigned = data.rooms.flatMap((room) => room.participants)
  if (assigned.length === 0) {
    return (
      <Alert className="bg-accent">
        <AlertTriangle aria-hidden />
        <AlertTitle>{t("roomWarnings.notStartedTitle")}</AlertTitle>
        <AlertDescription>{t("roomWarnings.notStartedBody")}</AlertDescription>
      </Alert>
    )
  }
  // Confirmed people without a bed are not repeated here: the unassigned block shows them.
  if (summary.violations === 0) {
    return (
      <p
        role="status"
        className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"
      >
        <span className="flex items-center gap-2">
          <CheckCircle2
            className="size-4 shrink-0 text-status-success"
            aria-hidden
          />
          {t("roomWarnings.noneTitle")}
        </span>
        {isSharedMode ? <span className="text-xs">{t("roomWarnings.sharedNote")}</span> : null}
      </p>
    )
  }
  return (
    <div
      role="status"
      aria-label={t("roomWarnings.summaryTitle")}
      className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-lg bg-status-warning-bg px-4 py-2.5 text-center text-sm"
    >
      <span className="flex items-center gap-2 font-medium">
        <AlertTriangle
          className="size-4 text-status-warning"
          aria-hidden
        />
        <span className="font-bold">{summary.violations}</span>
        {t("roomWarnings.violations", { count: summary.violations })}
      </span>
      {isSharedMode ? (
        <span className="text-xs text-muted-foreground">{t("roomWarnings.sharedNote")}</span>
      ) : null}
    </div>
  )
}
