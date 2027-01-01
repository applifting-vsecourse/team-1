import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"

import { ROOM_COLUMNS } from "./constants"
import { RoomOverviewOccupancy } from "./RoomOverviewOccupancy"
import { RoomOverviewTitle } from "./RoomOverviewTitle"
import type { RoomControls } from "./types"

export function RoomOverviewHeader({
  room,
  controls,
  isCompact,
}: {
  room: AssignmentRoom
  controls?: RoomControls
  isCompact?: boolean
}) {
  const { t } = useTranslation("events")
  const { roomCapacityLabel } = useAssignmentLabels()
  const selection = controls?.selection
  return (
    <div
      className={cn(
        "flex flex-col gap-2 p-3 print:flex-row print:items-center print:justify-between print:gap-3 print:px-2 print:py-2",
        isCompact && "grid grid-cols-[minmax(0,1fr)_auto] items-center px-4 print:flex",
        isCompact && ROOM_COLUMNS,
      )}
    >
      <RoomOverviewTitle
        room={room}
        controls={controls}
        isCompact={isCompact}
      />
      {controls ? (
        <span
          className={cn(
            "text-sm print:hidden",
            isCompact && "col-start-1 row-start-2 md:col-start-2 md:row-start-1",
            selection && "max-md:pl-8",
          )}
        >
          {roomCapacityLabel(room)}
        </span>
      ) : null}
      <RoomOverviewOccupancy
        room={room}
        controls={controls}
        isCompact={isCompact}
      />
      {selection && occupiedBeds(room) > 0 ? (
        <p className="col-span-2 pl-8 text-xs text-muted-foreground md:hidden print:hidden">
          {t("rooms.bulkRemove.occupied")}
        </p>
      ) : null}
      {isCompact ? (
        <div className="col-start-2 row-start-1 md:col-start-4 print:hidden">
          {controls?.actions}
        </div>
      ) : null}
    </div>
  )
}
