import type { ReactNode } from "react"
import { TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

export function BreakEvenHeadline({
  isCritical,
  children,
}: {
  isCritical: boolean
  children: ReactNode
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 text-2xl font-semibold tracking-[-0.015em]",
        isCritical ? "text-status-critical" : "text-status-success",
      )}
    >
      {isCritical ? (
        <TriangleAlert
          aria-hidden
          className="mt-1 size-6 shrink-0"
        />
      ) : null}
      <span className="min-w-0">{children}</span>
    </p>
  )
}
