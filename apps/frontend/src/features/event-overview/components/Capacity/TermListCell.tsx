import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/** A cell of a list row; below `lg` it names itself, above it the column header does. */
export function TermListCell({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <span className="w-20 shrink-0 text-xs text-muted-foreground lg:sr-only">{label}</span>
      {children}
    </span>
  )
}
