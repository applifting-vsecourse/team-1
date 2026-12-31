import type { ReactNode } from "react"
import { useDraggable } from "@dnd-kit/core"

import { cn } from "@/lib/utils"

import type { AssignmentParticipant } from "@/features/events/api/room-assignments"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { participantName } from "@/features/events/lib/room-assignment-labels"
import type { DragData } from "@/features/events/lib/room-drag"

export function DraggableName({
  participant,
  roomId,
  className,
  onMove,
  children,
}: {
  participant: AssignmentParticipant
  roomId: string
  className: string
  onMove: () => void
  children: ReactNode
}) {
  const data: DragData = {
    applicationTermId: participant.applicationTermId,
    name: participantName(participant),
    fromRoomId: roomId,
  }
  const { attributes, listeners, setActivatorNodeRef, setNodeRef, isDragging } = useDraggable({
    id: `bed:${participant.applicationTermId}`,
    data,
  })
  return (
    <span
      ref={setNodeRef}
      className={cn(className, isDragging && "opacity-40")}
    >
      <RoomDragHandle
        attributes={attributes}
        listeners={listeners}
        setActivatorNodeRef={setActivatorNodeRef}
        name={data.name}
        onClick={onMove}
      />
      {children}
    </span>
  )
}
