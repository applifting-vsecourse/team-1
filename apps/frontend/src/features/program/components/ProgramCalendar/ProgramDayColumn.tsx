import type { ReactNode } from "react"
import { useDroppable } from "@dnd-kit/core"

export function ProgramDayColumn({
  date,
  index,
  children,
  previews,
  isReadOnly,
}: {
  date: string
  index: number
  children: ReactNode
  previews: ReactNode
  isReadOnly: boolean
}) {
  const { setNodeRef } = useDroppable({ id: date, disabled: isReadOnly })
  return (
    <div
      ref={setNodeRef}
      data-program-day={date}
      className="relative grid min-w-0 grid-rows-subgrid border-l"
      style={{ gridColumn: index + 2, gridRow: "1 / -1" }}
    >
      {children}
      {/* Always mounted: WebKit stops a subgrid from following the shared time rows once an
          absolute element is inserted straight into it, so previews go into this layer. */}
      <div
        className="pointer-events-none relative col-start-1"
        style={{ gridRow: "1 / -1" }}
      >
        {previews}
      </div>
    </div>
  )
}
