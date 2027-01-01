import { useTranslation } from "react-i18next"

import type { OverviewBed } from "@/features/events/components/RoomsOverview/lib/room-overview"

import { FreeBedRow } from "./FreeBedRow"
import { ParticipantBedRow } from "./ParticipantBedRow"
import { TeamBedRow } from "./TeamBedRow"
import type { RoomControls } from "./types"

/** One line of a room: a participant, a member of the organizing team or a free bed. */
export function BedRow({
  bed,
  roomId,
  controls,
}: {
  bed: OverviewBed
  roomId: string
  controls?: RoomControls
}) {
  const { t } = useTranslation("events")
  const rowClass =
    "flex items-center gap-3 border-b border-border px-4 py-2.5 last:border-b-0 print:border-black/30 print:px-2"
  // Which bed is an extra one matters on paper only; on screen the room says how many it has.
  const extra = bed.isExtra ? (
    <span className="hidden shrink-0 text-xs text-black/70 lowercase print:inline">
      {t("roomOverview.extraBed")}
    </span>
  ) : null
  if (bed.kind === "free") {
    return (
      <FreeBedRow
        rowClass={rowClass}
        extra={extra}
      />
    )
  }
  if (bed.kind === "team") {
    return (
      <TeamBedRow
        member={bed.member}
        roomId={roomId}
        rowClass={rowClass}
        extra={extra}
        actions={
          controls?.canEdit
            ? {
                onMove: () => controls.onMoveTeam(bed.member),
                onRemove: () => controls.onRemoveTeam(bed.member),
              }
            : undefined
        }
      />
    )
  }
  return (
    <ParticipantBedRow
      participant={bed.participant}
      roomId={roomId}
      rowClass={rowClass}
      extra={extra}
      controls={controls}
    />
  )
}
