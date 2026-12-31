import { TriangleAlert } from "lucide-react"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
import { cn } from "@/lib/utils"

/** The one mark of a value over its limit: the row keeps its height, a touch screen gets a 44 px target.
 * Below `md` the button is 44 px by itself, so it is widened on tablets only. */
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
        "relative z-10 -my-1.5 text-field-error md:max-lg:after:absolute md:max-lg:after:-inset-1.5",
        className,
      )}
      contentClassName="w-max"
    />
  )
}
