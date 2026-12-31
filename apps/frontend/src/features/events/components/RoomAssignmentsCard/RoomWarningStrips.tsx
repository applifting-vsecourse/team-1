import { RoomWarningStrip } from "@/features/events/components/RoomWarningStrip/RoomWarningStrip"

import type { AssignmentRoomProps } from "./types"

/** Warning strips of a room; marked for the jump from the summary. */
export function RoomWarningStrips({
  room,
  warnings,
  onAcknowledge,
}: Pick<AssignmentRoomProps, "room" | "warnings" | "onAcknowledge">) {
  return warnings.map((warning) => (
    <div
      key={warning.kind}
      data-room-warning={warning.acknowledged ? "acknowledged" : "open"}
    >
      <RoomWarningStrip
        room={room}
        warning={warning}
        onAcknowledge={onAcknowledge}
      />
    </div>
  ))
}
