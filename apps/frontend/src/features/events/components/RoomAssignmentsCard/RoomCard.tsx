import { useDroppable } from "@dnd-kit/core"
import { useTranslation } from "react-i18next"

import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import { RoomRequirementsWarning } from "@/features/events/components/RoomRequirementsWarning"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"
import { hasRoomRequirementsWarning, openWarningKinds } from "@/features/events/lib/room-warnings"

import { AssignedParticipants } from "./AssignedParticipants"
import { PlacementMark } from "./PlacementMark"
import { RoomBadges } from "./RoomBadges"
import { RoomWarningStrips } from "./RoomWarningStrips"
import type { AssignmentRoomProps } from "./types"
import { WarningLabels } from "./WarningLabels"

/** Mobile card of a room: title, occupancy with a bar, the people stacked, then the room actions. */
export function RoomCard({
  term,
  room,
  isEligible,
  placementSequence,
  warnings,
  onAcknowledge,
  isDragActive,
  actions,
  peopleActions,
  isParticipantsOpen,
  onToggleParticipants,
}: AssignmentRoomProps) {
  const { t } = useTranslation("events")
  const { freeBedsLabel, roomCapacityLabel } = useAssignmentLabels()
  const { setNodeRef, isOver } = useDroppable({
    id: `card:${room.id}`,
    data: { roomId: room.id },
  })
  const isDropping = isEligible && isOver
  const occupied = occupiedBeds(room)
  const isFull = occupied >= room.beds
  const kinds = openWarningKinds(warnings)
  const isOvercrowded = kinds.includes("OVERCROWDED")
  const share = Math.min(100, Math.round((occupied / Math.max(1, room.beds)) * 100))
  return (
    <li
      ref={setNodeRef}
      className={cn(
        "flex flex-col overflow-hidden rounded-lg border border-border-strong bg-card nested:border-border",
        isDropping
          ? "bg-accent outline-2 -outline-offset-2 outline-ring"
          : isEligible && isDragActive
            ? "bg-muted"
            : kinds.length > 0 && "border-l-4 border-l-status-warning bg-status-warning-bg",
      )}
    >
      <div className="flex flex-col gap-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="font-semibold wrap-anywhere">{room.name}</span>
            <RoomBadges room={room} />
            <WarningLabels warnings={warnings} />
          </div>
          {actions}
        </div>
        <span className="text-sm">{roomCapacityLabel(room)}</span>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <span className="relative text-sm font-semibold whitespace-nowrap tabular-nums">
              <PlacementMark sequence={placementSequence} />
              <span className="font-normal">{t("roomAssignments.occupancyColumn")}: </span>
              <span>
                {occupied} / {room.beds}
              </span>
            </span>
            {isOvercrowded ? <OverCapacityTooltip excess={occupied - room.beds} /> : null}
          </div>
          <div
            role="presentation"
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"
          >
            <div
              className={cn("h-full rounded-full", isOvercrowded ? "bg-destructive" : "bg-primary")}
              style={{ width: `${share}%` }}
            />
          </div>
          {/* Unseen and without width when over: it still holds the row as tall as with the label. */}
          <Badge
            variant={isFull ? "secondary" : "success"}
            className={cn(isOvercrowded && "invisible -ml-3 w-0 border-x-0 px-0")}
          >
            {isOvercrowded ? "\u00a0" : freeBedsLabel(room)}
          </Badge>
        </div>
      </div>
      {occupied > 0 ? (
        <div className="border-t border-border px-3">
          <AssignedParticipants
            room={room}
            scope="card"
            isParticipantsOpen={isParticipantsOpen}
            onToggleParticipants={onToggleParticipants}
            peopleActions={peopleActions}
          />
        </div>
      ) : null}
      {hasRoomRequirementsWarning(room) ? (
        <div className="px-3 pb-3">
          <RoomRequirementsWarning
            term={term}
            room={room}
          />
        </div>
      ) : null}
      <RoomWarningStrips
        room={room}
        warnings={warnings}
        onAcknowledge={onAcknowledge}
      />
    </li>
  )
}
