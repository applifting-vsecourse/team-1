import type { ReactElement } from "react"

import { LabelTooltipTarget } from "@/components/ui/label-tooltip-target"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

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
          className={className}
          sideOffset={4}
        >
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
