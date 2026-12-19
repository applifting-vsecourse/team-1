import { TriangleAlert } from "lucide-react"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
import { cn } from "@/lib/utils"

/** A warning icon whose text is in the tooltip: a budget over its plan, a ride over its capacity. */
export function WarningTooltip({
  text,
  className,
  id,
}: {
  text: string
  className?: string
  id?: string
}) {
  return (
    <TouchHelpTooltip
      id={id}
      icon={<TriangleAlert aria-hidden />}
      label={text}
      text={text}
      className={cn("text-field-error", className)}
      contentClassName="w-max"
    />
  )
}
