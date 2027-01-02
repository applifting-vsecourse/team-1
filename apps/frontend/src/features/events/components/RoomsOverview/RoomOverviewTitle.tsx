import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { NightlyRoomIcon } from "@/features/events/components/NightlyRoomIcon"
import { RoomStatusIcon } from "@/features/events/components/RoomStatusIcon"
import { RoomWarningMark } from "@/features/events/components/RoomWarningMark"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"

import { RoomSelectionCheckbox } from "./RoomSelectionCheckbox"
import type { RoomControls } from "./types"

/** The checkbox of the bulk removal, the name of the room and its badges. */
export function RoomOverviewTitle({
  room,
  controls,
  isCompact,
}: {
  room: AssignmentRoom
  controls?: RoomControls
  isCompact?: boolean
}) {
  const { t } = useTranslation("events")
  const selection = controls?.selection
  return (
    <div className="flex min-w-0 items-center gap-2 md:gap-3">
      {selection ? (
        <span className="shrink-0 print:hidden">
          <RoomSelectionCheckbox
            name={room.name}
            isOccupied={occupiedBeds(room) > 0}
            isSelected={selection.isSelected}
            onChange={selection.onChange}
          />
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <h3 className="font-semibold wrap-anywhere">{room.name}</h3>
        {room.gender && !room.individual ? (
          <NightlyRoomIcon
            gender={room.gender}
            isPrintOnly={!controls}
          />
        ) : (
          <Badge
            variant="secondary"
            className="print:border-0 print:bg-transparent print:p-0 print:font-normal print:text-black/70 print:lowercase"
          >
            {room.individual ? t("rooms.individual") : t("roomOverview.mixed")}
          </Badge>
        )}
        {/* Figma: Pokoje · zamčený pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-26190 (mobile 28222-26313) */}
        {room.isLocked && controls ? (
          <RoomStatusIcon
            kind="room"
            name={room.name}
          />
        ) : null}
        {controls?.warnings
          .filter((warning) => warning.acknowledged)
          .map((warning) => (
            <RoomWarningMark
              key={warning.kind}
              warning={warning}
            />
          ))}
      </div>
      {isCompact ? null : controls?.actions}
    </div>
  )
}
