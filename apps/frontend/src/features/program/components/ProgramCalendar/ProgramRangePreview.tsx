import { cn } from "@/lib/utils"

import type { useProgramRange } from "@/features/program/hooks/useProgramRange"
import { timeRange } from "@/features/program/lib/days"

/** The time span being dragged out for a new block. */
export function ProgramRangePreview({
  preview,
}: {
  preview: NonNullable<ReturnType<typeof useProgramRange>["preview"]>
}) {
  return (
    <div
      aria-hidden
      data-program-range
      className={cn(
        "pointer-events-none absolute inset-x-0.5 z-20 rounded-md border-2 border-primary bg-primary/15",
        preview.phase === "cancelled" &&
          "border-dashed opacity-40 motion-safe:animate-out motion-safe:fade-out-0",
      )}
      style={{ top: preview.top, height: preview.height }}
    >
      {preview.phase !== "cancelled" && (
        <span
          className={cn(
            "absolute left-2 text-sm leading-4 font-semibold whitespace-nowrap text-foreground tabular-nums",
            preview.height >= 32 ? "top-2" : "top-1/2 -translate-y-1/2",
          )}
        >
          {timeRange(preview.range)}
        </span>
      )}
    </div>
  )
}
