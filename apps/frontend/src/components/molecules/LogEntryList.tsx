import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

export type LogEntryRow = {
  id: string
  /** What happened. */
  what: ReactNode
  /** The line under it, e.g. „date · who“. */
  meta: ReactNode
}

/** A list of log entries: what happened with the date and author under it. Shared by the change history and the access log. */
export function LogEntryList({
  entries,
  className,
  whatClassName,
}: {
  entries: LogEntryRow[]
  /** Replaces the default top padding of the list. */
  className?: string
  whatClassName?: string
}) {
  return (
    <ul className={cn("flex flex-col gap-3", className ?? "pt-1")}>
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-col gap-0.5"
        >
          <p className={whatClassName}>{entry.what}</p>
          <p className="text-xs text-muted-foreground">{entry.meta}</p>
        </li>
      ))}
    </ul>
  )
}
