import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

// Figma (Design system v2): Togena / Registration / Summary row · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27437-3740
// The label sits left of the value from `sm`, above it on a phone; rows are split by a hairline.
export function SummaryRow({
  label,
  isLabelHidden = false,
  aside,
  children,
}: {
  label: string
  /** The next term under the first one: the label is read, not shown. */
  isLabelHidden?: boolean
  /** A state badge or the copy action at the end of the row. */
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    // From `sm` a grid: the label column stays 11rem even when the label is only read (next terms).
    <div className="flex flex-col gap-1 border-t border-border py-2 first:border-t-0 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center sm:gap-4">
      <dt className={cn("text-sm text-muted-foreground", isLabelHidden && "sr-only")}>{label}</dt>
      <dd className="flex min-h-8 min-w-0 items-center gap-3 sm:col-start-2">
        <div className="min-w-0 flex-1 wrap-anywhere">{children}</div>
        {aside}
      </dd>
    </div>
  )
}
