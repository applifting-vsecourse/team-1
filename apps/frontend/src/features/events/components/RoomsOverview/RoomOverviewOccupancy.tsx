import { useTranslation } from "react-i18next"

import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"

import type { RoomControls } from "./types"

/** Occupied beds of all; outside of the compact list also with a bar and the free beds. */
export function RoomOverviewOccupancy({
  room,
  controls,
  isCompact,
}: {
  room: AssignmentRoom
  controls?: RoomControls
  isCompact?: boolean
}) {
  const { t } = useTranslation("events")
  const { freeBedsLabel } = useAssignmentLabels()
  const selection = controls?.selection
  const count = occupiedBeds(room)
  const isFull = count >= room.beds
  const isOvercrowded =
    controls?.warnings.some((warning) => warning.kind === "OVERCROWDED" && !warning.acknowledged) ??
    false
  const share = Math.min(100, Math.round((count / Math.max(1, room.beds)) * 100))
  return (
    <div
      className={cn(
        "flex items-center gap-3",
        isCompact && "col-start-1 row-start-3 md:col-start-3 md:row-start-1",
        selection && "max-md:pl-8",
      )}
    >
      <span className="text-sm font-semibold whitespace-nowrap">
        <span className={cn("font-normal print:hidden", isCompact && "md:sr-only")}>
          {t("roomAssignments.occupancyColumn")}:{" "}
        </span>
        <span>
          {count} / {room.beds}
        </span>
        {room.extraBeds > 0 ? (
          <span className="hidden print:inline">
            {" · "}
            {t("roomOverview.printExtraBeds", { count: room.extraBeds })}
          </span>
        ) : null}
      </span>
      {isOvercrowded ? (
        <span className="-ml-2 print:hidden">
          <OverCapacityTooltip excess={count - room.beds} />
        </span>
      ) : null}
      {isCompact ? null : (
        <div
          role="presentation"
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary print:hidden"
        >
          <div
            className={cn("h-full rounded-full", isOvercrowded ? "bg-destructive" : "bg-primary")}
            style={{ width: `${share}%` }}
          />
        </div>
      )}
      {isCompact ? null : (
        <Badge
          variant={isFull ? "secondary" : "success"}
          className="print:hidden"
        >
          {freeBedsLabel(room)}
        </Badge>
      )}
    </div>
  )
}
