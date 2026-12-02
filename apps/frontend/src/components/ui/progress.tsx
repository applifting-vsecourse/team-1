import * as React from "react"
import { Progress as ProgressPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

// Figma (Design system): DS / Progress · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=13147-21063
function Progress({
  className,
  value,
  isInline = false,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & {
  /** Use phrasing elements so the indicator can be placed inside a button. */
  isInline?: boolean
}) {
  const indicator = (
    <ProgressPrimitive.Indicator
      asChild={isInline}
      data-slot="progress-indicator"
      className={cn(
        "h-full w-full flex-1 bg-primary motion-safe:transition-transform",
        isInline && "block",
      )}
      style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
    >
      {isInline ? <span /> : null}
    </ProgressPrimitive.Indicator>
  )
  return (
    <ProgressPrimitive.Root
      value={value}
      data-slot="progress"
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-accent",
        isInline && "block",
        className,
      )}
      {...props}
      asChild={isInline || props.asChild}
    >
      {isInline ? <span>{indicator}</span> : indicator}
    </ProgressPrimitive.Root>
  )
}

export { Progress }
