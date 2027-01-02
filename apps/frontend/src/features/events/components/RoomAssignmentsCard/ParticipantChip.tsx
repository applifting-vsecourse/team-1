import { useDraggable } from "@dnd-kit/core"

import { cn } from "@/lib/utils"

import type { AssignmentParticipant, AssignmentRoom } from "@/features/events/api/room-assignments"
import { ParticipantGenderIcon } from "@/features/events/components/ParticipantGenderIcon"
import { RoomApplicationName } from "@/features/events/components/RoomApplicationName"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { RoomStatusIcon } from "@/features/events/components/RoomStatusIcon"
import { assignmentChipClass, participantName } from "@/features/events/lib/room-assignment-labels"
import type { DragData } from "@/features/events/lib/room-drag"

import { ParticipantChipMenu } from "./ParticipantChipMenu"

/** The name opens the application and the grip starts a drag. */
// Figma (Design system v2): Ubytování · Rozřazování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-23431 (360 px: 28222-23905)
export function ParticipantChip({
  participant,
  room,
  scope,
  onMove,
  onRemove,
  onToggleLock,
}: {
  participant: AssignmentParticipant
  room: AssignmentRoom
  /** The table and the mobile cards are both in the DOM; their draggables need their own ids. */
  scope: "row" | "card"
  onMove: () => void
  onRemove: () => void
  onToggleLock: () => void
}) {
  const isBlock = scope === "card"
  const name = participantName(participant)
  const data: DragData = {
    applicationTermId: participant.applicationTermId,
    name,
    fromRoomId: room.id,
  }
  const { attributes, listeners, setActivatorNodeRef, setNodeRef, isDragging } = useDraggable({
    id: `chip:${scope}:${participant.applicationTermId}`,
    data,
  })
  return (
    <div
      ref={setNodeRef}
      className={cn(
        assignmentChipClass,
        isBlock && "min-h-control w-full flex-wrap justify-start",
        isDragging && "opacity-40",
      )}
    >
      <RoomDragHandle
        attributes={attributes}
        listeners={listeners}
        setActivatorNodeRef={setActivatorNodeRef}
        name={name}
        onClick={onMove}
      />
      <ParticipantGenderIcon gender={participant.gender} />
      <RoomApplicationName
        applicationId={participant.applicationId}
        name={name}
        className={isBlock ? "grow basis-24" : undefined}
      />
      <span className="ml-auto inline-flex shrink-0 items-center gap-1.5">
        {participant.isLocked && (
          <RoomStatusIcon
            kind="participant"
            name={name}
          />
        )}
        {participant.individualAccommodation && (
          <RoomStatusIcon
            kind="individual"
            name={name}
            note={participant.accommodationRequest}
          />
        )}
        <ParticipantChipMenu
          name={name}
          room={room}
          isBlock={isBlock}
          isLocked={participant.isLocked}
          onMove={onMove}
          onToggleLock={onToggleLock}
          onRemove={onRemove}
        />
      </span>
    </div>
  )
}
