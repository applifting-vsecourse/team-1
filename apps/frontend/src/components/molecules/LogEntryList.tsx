import type { ReactNode } from "react"

export type LogEntryRow = {
  id: string
  /** What happened. */
  what: ReactNode
  /** The line under it, e.g. „date · who“. */
  meta: ReactNode
}

/** A list of log entries: what happened with the date and author under it. Shared by the change history and the access log. */
export function LogEntryList({ entries }: { entries: LogEntryRow[] }) {
  return (
    <ul className="flex flex-col gap-3 pt-1">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-col gap-0.5"
        >
          <p>{entry.what}</p>
          <p className="text-xs text-muted-foreground">{entry.meta}</p>
        </li>
      ))}
    </ul>
  )
}
