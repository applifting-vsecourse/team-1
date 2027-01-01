import type { ReactNode } from "react"
import { CircleCheck } from "lucide-react"

import { cn } from "@/lib/utils"

export function EventSetupStep({
  number,
  isCurrent,
  isDone,
  label,
  children,
}: {
  number: number
  isCurrent: boolean
  isDone: boolean
  label: string | null
  children: ReactNode
}) {
  return (
    <li
      aria-current={isCurrent ? "step" : undefined}
      className={cn(
        "relative flex gap-3 rounded-control px-4 py-3",
        isCurrent ? "items-start bg-nav-active" : "items-center",
      )}
    >
      {isCurrent ? (
        <span
          aria-hidden="true"
          data-slot="step-indicator"
          className="absolute top-3 left-0 h-6 w-1 rounded-r-xs bg-nav-indicator"
        />
      ) : null}
      {isDone ? (
        <span className="flex size-6 shrink-0 items-center justify-center">
          <CircleCheck
            aria-hidden
            className="size-5 text-muted-foreground"
          />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] text-xs font-medium",
            isCurrent ? "border-foreground" : "border-border text-muted-foreground",
          )}
        >
          {number}
        </span>
      )}
      {children}
      {isDone ? <span className="text-sm text-muted-foreground">{label}</span> : null}
    </li>
  )
}
