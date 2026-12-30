import { Info } from "lucide-react"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"

export function SummaryCell({
  label,
  value,
  hint,
  isHintInTooltip = false,
}: {
  label: string
  value: string
  hint: string
  isHintInTooltip?: boolean
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border-b border-border p-5 even:border-l nth-last-[-n+2]:border-b-0 md:border-b-0 md:not-first:border-l">
      <p className="flex items-center gap-1 text-sm text-muted-foreground">
        {label}
        {isHintInTooltip ? (
          <TouchHelpTooltip
            label={label}
            icon={<Info aria-hidden />}
            text={hint}
            className="-my-2"
          />
        ) : null}
      </p>
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      {isHintInTooltip ? null : <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}
