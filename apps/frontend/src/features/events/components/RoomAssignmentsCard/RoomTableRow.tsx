import { useDroppable } from "@dnd-kit/core"

import { TableCell, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import { RoomRequirementsWarning } from "@/features/events/components/RoomRequirementsWarning"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { hasRoomRequirementsWarning, openWarningKinds } from "@/features/events/lib/room-warnings"

import { AssignedParticipants } from "./AssignedParticipants"
import { RoomBadges } from "./RoomBadges"
import { RoomOccupancy } from "./RoomOccupancy"
import { RoomWarningStrips } from "./RoomWarningStrips"
import type { AssignmentRoomProps } from "./types"
import { WarningLabels } from "./WarningLabels"

// Figma (Design system v2): Ubytování · přeplněný pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-41882 (360 px: 28384-42283)
// Figma: Rozřazování · zamčený pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-25565 (mobile 28222-25675)
/** Desktop row of a room: name with its gender, people as chips, occupancy and the room actions. */
export function RoomTableRow({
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
  const { roomCapacityLabel } = useAssignmentLabels()
  const { setNodeRef, isOver } = useDroppable({
    id: `row:${room.id}`,
    data: { roomId: room.id },
  })
  const isDropping = isEligible && isOver
  const isWarned = openWarningKinds(warnings).length > 0
  const hasRequirementsWarning = hasRoomRequirementsWarning(room)
  return (
    <>
      <TableRow
        ref={setNodeRef}
        className={cn(
          isDropping
            ? "bg-accent outline-2 -outline-offset-2 outline-ring"
            : isEligible && isDragActive
              ? "bg-muted"
              : isWarned && "bg-status-warning-bg hover:bg-status-warning-bg",
          (isWarned || hasRequirementsWarning) && "border-b-0",
        )}
      >
        <TableCell
          aria-label={room.name}
          className={cn(
            "pl-4 whitespace-normal",
            isWarned && "shadow-[inset_4px_0_0_0_var(--color-status-warning)]",
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* Name and gender stay side by side; a long name breaks inside its own width. */}
            <div className="flex items-center gap-2">
              <span className="max-w-40 min-w-6 text-right font-bold wrap-break-word tabular-nums">
                {room.name}
              </span>
              <RoomBadges room={room} />
            </div>
            <WarningLabels warnings={warnings} />
          </div>
        </TableCell>
        <TableCell className="min-w-40 whitespace-normal">
          <AssignedParticipants
            room={room}
            scope="row"
            isParticipantsOpen={isParticipantsOpen}
            onToggleParticipants={onToggleParticipants}
            peopleActions={peopleActions}
          />
        </TableCell>
        <TableCell className="w-40 whitespace-normal">{roomCapacityLabel(room)}</TableCell>
        <TableCell className="w-32">
          <RoomOccupancy
            placementSequence={placementSequence}
            room={room}
            warnings={warnings}
            isDropping={isDropping}
          />
        </TableCell>
        <TableCell className="w-px pr-4">
          <div className="flex items-center justify-end gap-1">{actions}</div>
        </TableCell>
      </TableRow>
      {isWarned || hasRequirementsWarning ? (
        <TableRow className="hover:bg-transparent">
          <TableCell
            colSpan={5}
            className={cn(
              "p-0",
              isWarned && "shadow-[inset_4px_0_0_0_var(--color-status-warning)]",
            )}
          >
            <RoomWarningStrips
              room={room}
              warnings={warnings}
              onAcknowledge={onAcknowledge}
            />
            {hasRequirementsWarning ? (
              <div className="px-4 pb-2 whitespace-normal">
                <RoomRequirementsWarning
                  term={term}
                  room={room}
                />
              </div>
            ) : null}
          </TableCell>
        </TableRow>
      ) : null}
    </>
  )
}
