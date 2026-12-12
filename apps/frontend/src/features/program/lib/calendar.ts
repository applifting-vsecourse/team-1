/** Height of one hour in the calendar, px. */
export const HOUR_HEIGHT = 48

const DEFAULT_FROM = 7
const DEFAULT_TO = 18
const DAY_END = 24

type Timed = { startTime: string; endTime: string }

/** `09:30` → 570 */
export function toMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(":").map(Number)
  return hours * 60 + minutes
}

export const clockTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`

// Short activities can expand their CSS grid track. Interpolate between the rendered
// track edges instead of assuming every pixel represents the same number of minutes.
export function interpolate(value: number, from: number[], to: number[]) {
  const last = from.length - 1
  if (value >= from[last]!) return to[last]!
  const end = from.findIndex((edge) => edge > value)
  if (end < 1) return to[0]!
  const part = (value - from[end - 1]!) / (from[end]! - from[end - 1]!)
  return to[end - 1]! + part * (to[end]! - to[end - 1]!)
}

/** Cumulative edges of the actual CSS grid rows, including content-driven expansion. */
export function trackOffsets(grid: HTMLElement): number[] {
  const sizes = getComputedStyle(grid).gridTemplateRows.split(" ").map(Number.parseFloat)
  const offsets = [0]
  for (const size of sizes) offsets.push(offsets[offsets.length - 1]! + size)
  return offsets
}

/** Use the full day for creation and expand the read-only view as needed to show its blocks. */
export function hourRange(blocks: Timed[], canCreate = false): { from: number; to: number } {
  if (canCreate) return { from: 0, to: DAY_END }

  let from = DEFAULT_FROM
  let to = DEFAULT_TO
  for (const block of blocks) {
    from = Math.min(from, Math.floor(toMinutes(block.startTime) / 60))
    if (toMinutes(block.endTime) > DEFAULT_TO * 60) to = DAY_END
  }
  return { from, to }
}

export type PlacedBlock<T extends Timed> = {
  block: T
  /** Column among the blocks it overlaps with, from 0. */
  column: number
  /** How many columns the overlapping group needs. */
  columns: number
}

/** Blocks of one day that overlap in time sit side by side; the rest take the full width. */
export function placeBlocks<T extends Timed>(blocks: T[]): PlacedBlock<T>[] {
  const sorted = [...blocks].sort(
    (a, b) =>
      toMinutes(a.startTime) - toMinutes(b.startTime) ||
      toMinutes(a.endTime) - toMinutes(b.endTime),
  )
  const placed: PlacedBlock<T>[] = []
  let group: PlacedBlock<T>[] = []
  let columnEnds: number[] = []
  let groupEnd = 0
  const closeGroup = () => {
    for (const item of group) item.columns = columnEnds.length
    placed.push(...group)
    group = []
    columnEnds = []
  }
  for (const block of sorted) {
    const start = toMinutes(block.startTime)
    if (group.length && start >= groupEnd) closeGroup()
    let column = columnEnds.findIndex((end) => end <= start)
    if (column === -1) column = columnEnds.length
    columnEnds[column] = toMinutes(block.endTime)
    groupEnd = Math.max(groupEnd, toMinutes(block.endTime))
    group.push({ block, column, columns: 1 })
  }
  closeGroup()
  return placed
}

/** Blocks of the same day whose time overlaps `start`–`end`; `exceptId` leaves out the block being edited. */
export function overlapping<T extends Timed & { id: string; date: string }>(
  blocks: T[],
  candidate: { date: string; startTime: string; endTime: string },
  exceptId?: string,
): T[] {
  const start = toMinutes(candidate.startTime)
  const end = toMinutes(candidate.endTime)
  return blocks.filter(
    (block) =>
      block.id !== exceptId &&
      block.date === candidate.date &&
      toMinutes(block.startTime) < end &&
      start < toMinutes(block.endTime),
  )
}

/**
 * Overlaps of same-day blocks in which at least one block is in `trackedIds` (the blocks a copy
 * created), computed from the current blocks, so the warning follows every edit and delete.
 * `first` is the tracked block, `second` the other one.
 */
export function trackedOverlaps<T extends Timed & { id: string; date: string; name: string }>(
  blocks: T[],
  trackedIds: ReadonlySet<string>,
): { date: string; first: string; second: string }[] {
  const found: { date: string; first: string; second: string }[] = []
  blocks.forEach((block, index) => {
    if (!trackedIds.has(block.id)) return
    for (const other of overlapping(blocks, block, block.id)) {
      // A pair of tracked blocks is reported once, from the earlier one.
      if (trackedIds.has(other.id) && blocks.indexOf(other) < index) continue
      found.push({ date: block.date, first: block.name, second: other.name })
    }
  })
  return found
}

const VISIBLE_LANES = 2

export function calendarLanes<T extends Timed>(blocks: T[]) {
  const placed = placeBlocks(blocks)
  const visible = placed.filter(({ column }) => column < VISIBLE_LANES)
  const overflow: { startTime: string; endTime: string; hidden: T[] }[] = []
  for (const { block, column } of placed) {
    if (column < VISIBLE_LANES) continue
    const last = overflow.at(-1)
    if (last && block.startTime < last.endTime) {
      last.hidden.push(block)
      if (block.endTime > last.endTime) last.endTime = block.endTime
    } else {
      overflow.push({ startTime: block.startTime, endTime: block.endTime, hidden: [block] })
    }
  }
  return {
    visible,
    overflow: overflow.map((group) => ({
      ...group,
      blocks: placed
        .filter(({ block }) => block.startTime < group.endTime && group.startTime < block.endTime)
        .map(({ block }) => block),
    })),
  }
}
