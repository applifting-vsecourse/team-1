import { TriangleAlert } from "lucide-react"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
import { cn } from "@/lib/utils"

/** The one mark of a value over its limit. It takes 16 px of height, no more than the smallest text
 * line, so a row is as tall with it as without; on a touch screen the 44 px target is drawn around it. */
// Figma (Design system v2): #1206 / Vzor · překročení hodnoty · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-116931 (360 px: 28384-117167)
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
      className={cn(
        // Above a row's stretched link, so it opens the tooltip and not the row.
        "relative z-10 -my-2 text-field-error max-lg:after:absolute max-lg:after:-inset-1.5 max-md:size-8",
        className,
      )}
      contentClassName="w-max"
    />
  )
}
