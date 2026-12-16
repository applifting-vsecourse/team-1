import { useState } from "react"

import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { Checkbox } from "@/components/ui/checkbox"
import { LabelTooltipTarget } from "@/components/ui/label-tooltip-target"
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

// Figma (Design system v2): Vysvětlení zámku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-105639 (360 px: 28384-105986)
export function LockedModuleCheckbox({ id, reason }: { id: string; reason: string }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <TooltipProvider>
      <Tooltip
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <TooltipTrigger asChild>
          <LabelTooltipTarget>
            <Checkbox
              id={id}
              checked
              aria-disabled
              className="mt-0.5 cursor-not-allowed data-[state=checked]:bg-disabled-foreground"
              onClick={(event) => {
                // Touch doesn't trigger Radix tooltip hover. Keep the checkbox checked on every activation.
                event.preventDefault()
                setIsOpen(true)
              }}
            />
          </LabelTooltipTarget>
        </TooltipTrigger>
        <HelpTooltipContent
          align="start"
          alignOffset={-6}
          className="w-76"
        >
          {reason}
        </HelpTooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
