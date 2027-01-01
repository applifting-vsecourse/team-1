import { GripVertical } from "lucide-react"

import { cn } from "@/lib/utils"

import { assignmentChipClass } from "@/features/events/lib/room-assignment-labels"

/** The chip that follows the pointer while dragging. */
export function ParticipantGhost({ name }: { name: string }) {
  return (
    <span className={cn(assignmentChipClass, "cursor-grabbing border-border-strong bg-card")}>
      <GripVertical
        className="size-3 text-muted-foreground"
        aria-hidden
      />
      {name}
    </span>
  )
}
