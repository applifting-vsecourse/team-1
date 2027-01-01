import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/** One labelled fact of a bulk dialog: a small muted label above its value. */
export function BulkDetail({
  label,
  value,
  className,
}: {
  label: string
  value: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <div>{value}</div>
    </div>
  )
}
