import { useState, type ReactNode } from "react"

import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

export function TouchHelpTooltip({
  icon,
  label,
  text,
  id,
  className,
  contentClassName,
}: {
  icon: ReactNode
  label: string
  text: string
  id?: string
  className?: string
  contentClassName?: string
}) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <TooltipProvider>
      <Tooltip
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <TooltipTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="ghost"
            size="icon-sm"
            className={className}
            aria-label={label}
            onClick={(event) => {
              // Radix ignores touch hover and ordinarily dismisses a tooltip on click.
              event.preventDefault()
              setIsOpen(true)
            }}
          >
            {icon}
            {id ? <span className="sr-only">{text}</span> : null}
          </Button>
        </TooltipTrigger>
        <HelpTooltipContent className={contentClassName}>{text}</HelpTooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
