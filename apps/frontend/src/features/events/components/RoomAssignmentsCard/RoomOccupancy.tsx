import { useTranslation } from "react-i18next"

import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { cn } from "@/lib/utils"

import type { AssignmentRoom, RoomWarning } from "@/features/events/api/room-assignments"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"
import { openWarningKinds } from "@/features/events/lib/room-warnings"

import { PlacementMark } from "./PlacementMark"

export function RoomOccupancy({
  room,
  placementSequence,
  warnings,
  isDropping,
}: {
  room: AssignmentRoom
  warnings: RoomWarning[]
  isDropping: boolean
  placementSequence?: number
}) {
  const { t } = useTranslation("events")
  const { freeBedsLabel } = useAssignmentLabels()
  const kinds = openWarningKinds(warnings)
  return (
    <div className="flex flex-col items-start gap-1 text-sm">
      <div className="flex items-center">
        <span className="relative px-2 py-1 font-medium tabular-nums">
          <PlacementMark sequence={placementSequence} />
          {occupiedBeds(room)} / {room.beds}
        </span>
        {kinds.includes("OVERCROWDED") ? (
          <OverCapacityTooltip excess={occupiedBeds(room) - room.beds} />
        ) : null}
      </div>
      {/* Blank when over, so the row keeps its height. */}
      <span className={cn("font-medium", isDropping ? "text-link" : "text-muted-foreground")}>
        {kinds.includes("OVERCROWDED")
          ? "\u00a0"
          : isDropping
            ? t("roomAssignments.dropHere")
            : freeBedsLabel(room)}
      </span>
    </div>
  )
}
