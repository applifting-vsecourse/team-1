import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type DetailItemProps = {
  label: string
  children: ReactNode
  className?: string
}

/** A label with its value under it, for summaries (the current e-mail, a pending change). */
export function DetailItem({ label, children, className }: DetailItemProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="break-words">{children}</p>
    </div>
  )
}
