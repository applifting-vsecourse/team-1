import type { ReactNode } from "react"
import { DndContext, DragOverlay, pointerWithin } from "@dnd-kit/core"
import { createPortal } from "react-dom"

import type { RoomDnd } from "@/features/events/hooks/useRoomDnd"

import { ParticipantGhost } from "./ParticipantGhost"

/** The drag and drop context of a view with the ghost that follows the pointer. */
export function RoomDndLayer({ dnd, children }: { dnd: RoomDnd; children: ReactNode }) {
  return (
    <DndContext
      sensors={dnd.sensors}
      collisionDetection={pointerWithin}
      onDragStart={dnd.onDragStart}
      onDragEnd={dnd.onDragEnd}
      onDragCancel={dnd.onDragCancel}
    >
      {children}
      {/* In a portal: inside the card an ancestor offset the fixed overlay to a screen corner. */}
      {createPortal(
        <DragOverlay dropAnimation={null}>
          {dnd.dragged ? <ParticipantGhost name={dnd.dragged.name} /> : null}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  )
}
