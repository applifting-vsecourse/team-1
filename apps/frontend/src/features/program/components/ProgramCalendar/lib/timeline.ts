import type { ProgramBlock } from "@/features/program/api/program"
import { calendarLanes, HOUR_HEIGHT, hourRange, toMinutes } from "@/features/program/lib/calendar"
import { calendarDays } from "@/features/program/lib/days"

const DAY_COLUMN_MIN_WIDTH = 120

/** Grid of the calendar: its days, hours, row boundaries and the blocks of each day in lanes. */
export function timelineLayout(
  term: { startsOn: string; endsOn: string; blocks: ProgramBlock[] },
  canCreate: boolean,
) {
  const days = calendarDays(term)
  const { from, to } = hourRange(term.blocks, canCreate)
  const hours = Array.from({ length: to - from }, (_, index) => from + index)
  const dayLayouts = days.map((day) => ({
    day,
    ...calendarLanes(term.blocks.filter((block) => block.date === day)),
  }))
  const columns = `var(--time-column) repeat(${days.length}, minmax(${DAY_COLUMN_MIN_WIDTH}px, 1fr))`
  const daysMinWidth = days.length * DAY_COLUMN_MIN_WIDTH

  // Shared time tracks can grow to fit a short block's name and touch target on every day.
  const boundaries = [
    ...new Set([
      ...hours.map((hour) => hour * 60),
      to * 60,
      ...term.blocks.flatMap((block) => [toMinutes(block.startTime), toMinutes(block.endTime)]),
    ]),
  ].sort((a, b) => a - b)
  const line = (minutes: number) => boundaries.indexOf(minutes) + 1
  const rows = boundaries
    .slice(1)
    .map((end, i) => `minmax(${((end - boundaries[i]!) * HOUR_HEIGHT) / 60}px, auto)`)
    .join(" ")

  return { days, hours, dayLayouts, columns, daysMinWidth, boundaries, line, rows }
}
