import { Info } from "lucide-react"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"

/** A label, a big value and a hint under it. */
// Figma (Design system v2): Nastavení akce · Poplatek za akci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28315-4952 (360 px: node-id=28319-26774)
export function FeeMetric({
  label,
  value,
  hint,
  isHintInTooltip = false,
  className,
}: {
  label: string
  value: string
  hint: string
  isHintInTooltip?: boolean
  className?: string
}) {
  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-1 ${className ?? ""}`}>
      <dt className="flex items-center gap-1 text-sm text-muted-foreground">
        {label}
        {isHintInTooltip ? (
          <TouchHelpTooltip
            label={label}
            icon={<Info aria-hidden />}
            text={hint}
            className="-my-2"
          />
        ) : null}
      </dt>
      <dd className="text-2xl font-semibold tracking-tight">{value}</dd>
      {isHintInTooltip ? null : <dd className="text-sm text-muted-foreground">{hint}</dd>}
    </div>
  )
}
