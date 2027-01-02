import { DateTile } from "@/components/atoms/DateTile"

import type { ProgramBlock } from "@/features/program/api/program"
import { formatDay, formatDayHeader } from "@/features/program/lib/days"

import { ProgramDayMenu, type CopyDayAction } from "./ProgramDayMenu"

export function ProgramDayHeaders({
  term,
  days,
  columns,
  highlightedDay,
  isMovePending,
  onCopyDay,
}: {
  term: { startsOn: string; endsOn: string; blocks: ProgramBlock[] }
  days: string[]
  columns: string
  highlightedDay?: string
  isMovePending: boolean
  onCopyDay?: CopyDayAction
}) {
  return (
    <div
      className="grid border-b"
      style={{ gridTemplateColumns: columns }}
    >
      <div className="sticky left-0 z-20 bg-card" />
      {days.map((day) => {
        const { weekday } = formatDayHeader(day)
        return (
          <div
            key={day}
            data-highlighted={highlightedDay === day}
            className="flex min-h-12 min-w-0 items-center gap-1 border-l bg-wash px-1.5 text-xs data-[highlighted=true]:bg-accent"
          >
            <DateTile
              date={day}
              className="my-1 w-10"
            />
            <h2 className="relative min-w-0">
              <span
                className="block truncate font-medium"
                aria-hidden
              >
                {weekday}
              </span>
              <span className="sr-only">{formatDay(day)}</span>
            </h2>
            {onCopyDay && day >= term.startsOn && day <= term.endsOn && (
              <ProgramDayMenu
                isCompact
                day={day}
                canCopy={!isMovePending && term.blocks.some((block) => block.date === day)}
                onCopy={onCopyDay}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
