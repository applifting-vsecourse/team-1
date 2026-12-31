import type { ReactElement } from "react"

import { LabelTooltipTarget } from "@/components/ui/label-tooltip-target"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export function LabelTooltip({
  label,
  children,
  className,
}: {
  label: string
  children: ReactElement
  className?: string
}) {
  return (
    <TooltipProvider delayDuration={400}>
      <Tooltip>
        <TooltipTrigger asChild>
          <LabelTooltipTarget>{children}</LabelTooltipTarget>
        </TooltipTrigger>
        <TooltipContent
          // A label with a name in it may be wider than the screen; then it wraps.
          className={cn("max-w-[calc(100vw-2rem)] wrap-anywhere", className)}
          sideOffset={4}
        >
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
