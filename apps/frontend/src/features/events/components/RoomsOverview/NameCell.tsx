import type { ReactNode } from "react"

import type { AssignmentParticipant } from "@/features/events/api/room-assignments"

import { DraggableName } from "./DraggableName"

/** The participant cell surrounds the name with space for dragging to another room. */
export function NameCell({
  participant,
  roomId,
  onMove,
  children,
}: {
  participant: AssignmentParticipant
  roomId: string
  onMove?: () => void
  children: ReactNode
}) {
  const className = "flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1"
  return onMove ? (
    <DraggableName
      participant={participant}
      roomId={roomId}
      className={className}
      onMove={onMove}
    >
      {children}
    </DraggableName>
  ) : (
    <span className={className}>{children}</span>
  )
}
