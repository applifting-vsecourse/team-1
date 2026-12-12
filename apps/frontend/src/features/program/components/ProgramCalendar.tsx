import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { DndContext, PointerSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core"
import { useTranslation } from "react-i18next"

import { ActiveCorners } from "@/components/atoms/ActiveCorners"
import { DateTile } from "@/components/atoms/DateTile"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

import type { ProgramBlock } from "@/features/program/api/program"
import { useProgramRange, type ProgramRange } from "@/features/program/hooks/useProgramRange"
import { calendarLanes, HOUR_HEIGHT, hourRange, toMinutes } from "@/features/program/lib/calendar"
import { calendarDays, formatDay, formatDayHeader, timeRange } from "@/features/program/lib/days"

import type { OnBlockAction } from "./ProgramBlockMenu"
import { ProgramCalendarBlock } from "./ProgramCalendarBlock"
import { ProgramCalendarOverflow, type SelectProgramBlock } from "./ProgramCalendarOverflow"
import { ProgramDayAgenda } from "./ProgramDayAgenda"
import { ProgramDayMenu, type CopyDayAction } from "./ProgramDayMenu"
import { ProgramDayColumn, useProgramDrag } from "./ProgramDrag"

const DAY_COLUMN_MIN_WIDTH = 120
const AGENDA_QUERY = "(width < 48rem)"

function subscribeToAgendaViewport(onChange: () => void) {
  const query = window.matchMedia?.(AGENDA_QUERY)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

const showAgenda = () => window.matchMedia?.(AGENDA_QUERY).matches ?? false

type CalendarProps = {
  term: { startsOn: string; endsOn: string; blocks: ProgramBlock[] }
  onSelect: SelectProgramBlock
  onAction?: OnBlockAction
  copyHighlight?: { date: string; id: string } | null
  onMove?: (block: ProgramBlock) => void
  onCreate?: (range: ProgramRange) => void
  hasRangeEditor?: boolean
  isSaving?: boolean
  onCopyDay?: CopyDayAction
}

export function ProgramCalendar({
  compactView,
  onDayChange,
  shownDay,
  ...props
}: CalendarProps & {
  compactView?: ReactNode
  onDayChange?: (day: string) => void
  shownDay?: string
}) {
  const [selectedDay, setSelectedDay] = useState(props.term.startsOn)
  const isCompact = useSyncExternalStore(subscribeToAgendaViewport, showAgenda, () => false)
  if (!isCompact)
    {return (
      <TooltipProvider delayDuration={350}>
        <ProgramTimeline {...props} />
      </TooltipProvider>
    )}

  return (
    compactView ?? (
      <ProgramDayAgenda
        term={props.term}
        onSelect={props.onSelect}
        selectedDay={shownDay ?? selectedDay}
        onAction={props.onAction}
        highlightedId={props.copyHighlight?.id}
        onCopyDay={props.onCopyDay}
        onDayChange={(day) => {
          setSelectedDay(day)
          onDayChange?.(day)
        }}
      />
    )
  )
}

// Design: Figma (Design system) US-66 · O35 Program termínu (calendar) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23263-91745
/**
 * The program of a term as a calendar: a column per day of the term, hours down the side and every
 * block drawn over its time span. Short blocks can truncate their titles; a click on any block
 * opens its details (`onSelect`).
 */
// Figma: #1112 · Pevné sloupce a souběhy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-66209
// Figma: #660 · Drag selection and cancellation · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-44849
function ProgramTimeline({
  term,
  onSelect,
  onAction,
  onMove,
  copyHighlight,
  onCreate,
  hasRangeEditor,
  isSaving = false,
  onCopyDay,
}: CalendarProps) {
  const { t } = useTranslation("program")
  const days = calendarDays(term)
  const { from, to } = hourRange(term.blocks, Boolean(onCreate))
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
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (copyHighlight?.id) {
      grid.current
        ?.querySelector('[data-program-day] [data-highlighted="true"]')
        ?.scrollIntoView?.({ block: "nearest", inline: "nearest" })
    }
  }, [copyHighlight])
  const drag = useProgramDrag(term, days, boundaries, grid, onMove)
  const selection = useProgramRange(
    boundaries,
    term,
    drag.preview || isSaving ? undefined : onCreate,
  )
  const rangePreview =
    selection.preview?.phase === "released" && !hasRangeEditor ? null : selection.preview
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const conflictNames = drag.conflicts
    .map(({ name, minutes }) => t("move.overlap", { name, count: minutes }))
    .join(" ")
  const calendar = (
    <section
      aria-label={t("calendarLabel")}
      className="scroll-pl-(--time-column) overflow-x-auto rounded-lg border border-border-strong bg-card [--time-column:3rem] md:[--time-column:3.5rem] nested:border-border"
    >
      <div style={{ minWidth: `calc(var(--time-column) + ${String(daysMinWidth)}px)` }}>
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
                data-highlighted={copyHighlight?.date === day}
                className="flex min-h-12 min-w-0 items-center gap-1 border-l bg-wash px-1.5 text-xs data-[highlighted=true]:bg-wash"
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
                    canCopy={term.blocks.some((block) => block.date === day)}
                    onCopy={onCopyDay}
                  />
                )}
              </div>
            )
          })}
        </div>
        <div
          ref={grid}
          {...selection.handlers}
          className="relative grid"
          style={{ gridTemplateColumns: columns, gridTemplateRows: rows }}
        >
          {hours.map((hour) => (
            <div
              key={hour}
              aria-hidden
              className="pointer-events-none col-span-full border-t border-border"
              style={{ gridRow: line(hour * 60) }}
            />
          ))}
          <div
            aria-hidden
            className="sticky left-0 z-10 col-start-1 bg-card"
            style={{ gridRow: "1 / -1" }}
          />
          {hours.map((hour) => (
            <span
              key={hour}
              aria-hidden
              className="sticky left-0 z-20 col-start-1 self-start bg-card pr-2 text-right text-xs font-medium text-muted-foreground tabular-nums"
              style={{ gridRow: line(hour * 60) }}
            >
              {String(hour).padStart(2, "0")}:00
            </span>
          ))}
          {dayLayouts.map(({ day, visible, overflow }, index) => (
            <ProgramDayColumn
              key={day}
              date={day}
              index={index}
              isReadOnly={!onMove || day < term.startsOn || day > term.endsOn}
              previews={
                <>
                  {rangePreview?.range.date === day && (
                    <div
                      aria-hidden
                      data-program-range
                      className={cn(
                        "pointer-events-none absolute inset-x-0.5 z-20 rounded-md border-2 border-primary bg-primary/15",
                        rangePreview.phase === "cancelled" &&
                          "border-dashed opacity-40 motion-safe:animate-out motion-safe:fade-out-0",
                      )}
                      style={{ top: rangePreview.top, height: rangePreview.height }}
                    >
                      {rangePreview.phase !== "cancelled" && (
                        <span
                          className={cn(
                            "absolute left-2 text-sm leading-4 font-semibold whitespace-nowrap text-foreground tabular-nums",
                            rangePreview.height >= 32 ? "top-2" : "top-1/2 -translate-y-1/2",
                          )}
                        >
                          {timeRange(rangePreview.range)}
                        </span>
                      )}
                    </div>
                  )}
                  {drag.preview?.date === day && (
                    <div
                      aria-hidden
                      data-program-preview
                      data-status="active"
                      style={drag.previewStyle()}
                      className={`group pointer-events-none absolute inset-x-0.5 z-20 flex min-h-control flex-col justify-center overflow-hidden rounded-lg border px-3 text-sm ${conflictNames ? "border-destructive bg-card text-destructive" : "border-border bg-accent text-accent-foreground opacity-[.92]"}`}
                    >
                      <span className="truncate font-medium">{drag.preview.name}</span>
                      <span className="text-xs">{timeRange(drag.preview)}</span>
                      {!conflictNames && <ActiveCorners />}
                    </div>
                  )}
                </>
              }
            >
              {visible.map((item) => (
                <ProgramCalendarBlock
                  key={item.block.id}
                  {...item}
                  gridRow={`${line(toMinutes(item.block.startTime))} / ${line(toMinutes(item.block.endTime))}`}
                  onSelect={onSelect}
                  onAction={onAction}
                  onMoveKeyDown={onMove && drag.keyDown}
                  isHighlighted={copyHighlight?.id === item.block.id}
                  isSaving={isSaving}
                  isSource={drag.preview?.id === item.block.id}
                />
              ))}
              {overflow.map((group) => (
                <ProgramCalendarOverflow
                  key={group.startTime}
                  {...group}
                  gridRow={`${line(toMinutes(group.startTime))} / ${line(toMinutes(group.endTime))}`}
                  onSelect={onSelect}
                  onAction={onAction}
                  isHighlighted={group.hidden.some(({ id }) => copyHighlight?.id === id)}
                />
              ))}
            </ProgramDayColumn>
          ))}
        </div>
      </div>
    </section>
  )
  if (!onMove) return calendar
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{
        screenReaderInstructions: { draggable: t("move.instructions") },
        announcements: {
          onDragStart: () => undefined,
          onDragOver: () => undefined,
          onDragEnd: () => undefined,
          onDragCancel: () => undefined,
        },
      }}
      onDragStart={({ active }) => drag.pointerStart(active.id)}
      onDragMove={drag.pointerMove}
      onDragOver={drag.pointerMove}
      onDragEnd={drag.pointerEnd}
      onDragCancel={drag.cancel}
    >
      {calendar}
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={
          drag.preview
            ? `text-sm ${conflictNames ? "text-destructive" : "text-muted-foreground"}`
            : "sr-only"
        }
      >
        {drag.preview &&
          (conflictNames
            ? drag.message + " " + conflictNames
            : drag.message + " " + t("move.hint"))}
      </p>
    </DndContext>
  )
}
