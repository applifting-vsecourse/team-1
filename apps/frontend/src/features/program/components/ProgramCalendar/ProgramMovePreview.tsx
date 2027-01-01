import type { CSSProperties } from "react"

import { ActiveCorners } from "@/components/atoms/ActiveCorners"

import type { ProgramBlock } from "@/features/program/api/program"
import { timeRange } from "@/features/program/lib/days"

/** Where the moved block would land. */
export function ProgramMovePreview({
  block,
  style,
  hasConflict,
}: {
  block: ProgramBlock
  style: CSSProperties
  hasConflict: boolean
}) {
  return (
    <div
      aria-hidden
      data-program-preview
      data-status="active"
      style={style}
      className={`group pointer-events-none absolute inset-x-0.5 z-20 flex min-h-control flex-col justify-center overflow-hidden rounded-lg border px-3 text-sm ${hasConflict ? "border-destructive bg-card text-destructive" : "border-border bg-accent text-accent-foreground opacity-[.92]"}`}
    >
      <span className="truncate font-medium">{block.name}</span>
      <span className="text-xs">{timeRange(block)}</span>
      {!hasConflict && <ActiveCorners />}
    </div>
  )
}
