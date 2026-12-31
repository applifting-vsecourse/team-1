import type { ReactNode } from "react"
import { useDroppable } from "@dnd-kit/core"

import { cn } from "@/lib/utils"

import type { RoomControls } from "./types"

export function DropShell({
  roomId,
  controls,
  className,
  children,
}: {
  roomId: string
  controls: RoomControls
  className: string
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `room:${roomId}`, data: { roomId } })
  const isDropping = controls.isEligible && isOver
  return (
    <div
      ref={setNodeRef}
      className={cn(
        className,
        controls.isDragActive &&
          controls.isEligible &&
          (isDropping ? "bg-accent outline-2 -outline-offset-2 outline-ring" : "bg-muted"),
      )}
    >
      {children}
    </div>
  )
}
