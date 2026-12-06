import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react"
import {
  DndContext,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { GripVertical, MapPin } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ActiveCorners } from "@/components/atoms/ActiveCorners"
import { DateTile } from "@/components/atoms/DateTile"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { ProgramBlock } from "@/features/program/api/program"
import { useProgramRange, type ProgramRange } from "@/features/program/hooks/useProgramRange"
import { HOUR_HEIGHT, hourRange, placeBlocks, toMinutes } from "@/features/program/lib/calendar"
import { calendarDays, formatDay, formatDayHeader, timeRange } from "@/features/program/lib/days"

import { ProgramBlockMenu, type OnBlockAction } from "./ProgramBlockMenu"
import { ProgramDayAgenda } from "./ProgramDayAgenda"
import { ProgramDayMenu, type CopyDayAction } from "./ProgramDayMenu"
import { ProgramDayColumn, useProgramDrag } from "./ProgramDrag"

const BLOCK_COLUMN_MIN_WIDTH = 150
const AGENDA_QUERY = "(width < 48rem)"

function subscribeToAgendaViewport(onChange: () => void) {
  const query = window.matchMedia?.(AGENDA_QUERY)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

const showAgenda = () => window.matchMedia?.(AGENDA_QUERY).matches ?? false

type CalendarProps = {
  term: { startsOn: string; endsOn: string; blocks: ProgramBlock[] }
  onSelect: (block: ProgramBlock) => void
  onAction?: OnBlockAction
  copyHighlight?: { date: string; id: string } | null
  onMove?: (block: ProgramBlock) => void
  onCreate?: (range: ProgramRange) => void
  hasRangeEditor?: boolean
  isSaving?: boolean
  onCopyDay?: CopyDayAction
}

export function ProgramCalendar({
  onDayChange,
  shownDay,
  ...props
}: CalendarProps & { onDayChange?: (day: string) => void; shownDay?: string }) {
  const [selectedDay, setSelectedDay] = useState(props.term.startsOn)
  const isCompact = useSyncExternalStore(subscribeToAgendaViewport, showAgenda, () => false)
  return isCompact ? (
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
  ) : (
    <ProgramTimeline {...props} />
  )
}

// Design: Figma (Design system) US-66 · O35 Program termínu (calendar) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23263-91745
/**
 * The program of a term as a calendar: a column per day of the term, hours down the side and every
 * block drawn over its time span with its full name. A click on a block opens its details (`onSelect`).
 */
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
  // Keep overlapping blocks readable by letting the existing calendar scroll by day.
  const dayLayouts = days.map((day) => {
    const blocks = placeBlocks(term.blocks.filter((block) => block.date === day))
    const columns = blocks.reduce((max, block) => Math.max(max, block.columns), 1)
    return { day, blocks, minWidth: columns * BLOCK_COLUMN_MIN_WIDTH }
  })
  const columns = [
    "var(--time-column)",
    ...dayLayouts.map(({ minWidth }) => `minmax(${String(minWidth)}px, 1fr)`),
  ].join(" ")

  const daysMinWidth = dayLayouts.reduce((sum, day) => sum + day.minWidth, 0)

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
        ?.querySelector('article[data-highlighted="true"]')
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
            const header = formatDayHeader(day)
            return (
              <div
                key={day}
                data-highlighted={copyHighlight?.date === day}
                className="flex min-h-12 items-center gap-2 border-l px-2 text-sm data-[highlighted=true]:bg-wash"
              >
                {onCopyDay && (
                  <DateTile
                    date={day}
                    className="my-1 w-10"
                  />
                )}
                <h2 className="relative flex items-center gap-2">
                  <span
                    className="font-medium"
                    aria-hidden={onCopyDay ? true : undefined}
                  >
                    {header.weekday}
                  </span>
                  {onCopyDay ? (
                    <span className="sr-only">{formatDay(day)}</span>
                  ) : (
                    <span className="text-muted-foreground">{header.date}</span>
                  )}
                </h2>
                {onCopyDay && day >= term.startsOn && day <= term.endsOn && (
                  <ProgramDayMenu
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
          {dayLayouts.map(({ day, blocks }, index) => (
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
              {blocks.map((item) => (
                <CalendarBlock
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

function CalendarBlock({
  block,
  column,
  columns,
  gridRow,
  onSelect,
  onMoveKeyDown,
  onAction,
  isSaving,
  isHighlighted,
  isSource,
}: {
  block: ProgramBlock
  column: number
  columns: number
  onAction?: OnBlockAction
  onMoveKeyDown?: (event: KeyboardEvent<HTMLButtonElement>, block: ProgramBlock) => void
  isSaving: boolean
  isHighlighted: boolean
  isSource?: boolean
  gridRow: string
  onSelect: (block: ProgramBlock) => void
}) {
  const { t } = useTranslation("program")
  const { attributes, listeners, setNodeRef, setActivatorNodeRef } = useDraggable({
    id: block.id,
    disabled: !onMoveKeyDown || isSaving,
  })
  const hasControls = Boolean(onAction ?? onMoveKeyDown)
  const minutes = toMinutes(block.endTime) - toMinutes(block.startTime)
  const place = minutes >= 60 ? block.place : null
  const controlSize = place ? "icon-sm" : "icon-xs"
  const labelRef = useRef<HTMLSpanElement>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  const [labelInset, setLabelInset] = useState(0)

  useLayoutEffect(() => {
    const label = labelRef.current
    const content = label?.parentElement
    const controls = controlsRef.current
    const card = content?.parentElement
    if (!content || !label || !controls || !card) return

    // The grid can stretch this block when a different day needs more space.
    // Keep the label full-width whenever it fits above the overlaid controls.
    const updateInset = () => {
      const labelBounds = label.getBoundingClientRect()
      const controlBounds = controls.getBoundingClientRect()
      const hasVerticalOverlap =
        labelBounds.bottom > controlBounds.top && labelBounds.top < controlBounds.bottom
      setLabelInset(hasVerticalOverlap ? controlBounds.width : 0)
    }

    updateInset()
    const observer = new ResizeObserver(updateInset)
    observer.observe(card)
    observer.observe(content)
    observer.observe(controls)
    return () => observer.disconnect()
  }, [hasControls, place])

  return (
    <article
      ref={setNodeRef}
      data-moving={isSource}
      data-highlighted={isHighlighted}
      className={cn(
        "group/block relative col-start-1 my-px min-h-control min-w-0 rounded-checkbox border-l-4 border-l-primary text-foreground transition-colors data-[moving=true]:opacity-40",
        onAction ? "bg-wash" : "bg-accent",
        isHighlighted && "bg-accent ring-1 ring-primary ring-inset",
      )}
      style={{
        gridRow,
        marginLeft: `calc(${String((column * 100) / columns)}% + 2px)`,
        width: `calc(${String(100 / columns)}% - 4px)`,
      }}
    >
      <Button
        type="button"
        variant="ghost"
        onPointerDown={(event) => {
          if (event.pointerType === "mouse") listeners?.onPointerDown?.(event)
        }}
        aria-label={t("info", { name: block.name })}
        className="absolute inset-0 size-full rounded-checkbox p-0 hover:bg-foreground/5 focus-visible:-outline-offset-2"
        onClick={() => {
          onSelect(block)
        }}
      />
      <div
        className={cn(
          "pointer-events-none relative flex min-w-0 flex-col gap-0.5 px-2 py-1",
          hasControls && (place ? "pb-1.5" : "pt-0.5"),
        )}
      >
        <span
          ref={place ? undefined : labelRef}
          style={{ marginInlineEnd: hasControls && !place ? labelInset : undefined }}
          className={cn(
            "text-sm leading-tight font-medium break-words text-foreground",
            hasControls && !place && minutes < 90 && "line-clamp-2",
          )}
        >
          {block.name}
        </span>
        {place && (
          <span
            ref={labelRef}
            style={{ marginInlineEnd: hasControls ? labelInset : undefined }}
            className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground"
          >
            <MapPin
              aria-hidden
              className="size-3 shrink-0"
            />
            <span className="sr-only">{t("placeLabel")}: </span>
            <span className="truncate">{place}</span>
          </span>
        )}
      </div>
      {hasControls && (
        <div
          ref={controlsRef}
          className="pointer-events-none absolute right-0 bottom-0 z-10 flex max-w-full items-center *:pointer-events-auto"
        >
          {onMoveKeyDown && (
            <Button
              type="button"
              variant="ghost"
              size={controlSize}
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              disabled={isSaving}
              data-program-move={block.id}
              aria-label={t("move.label", { name: block.name })}
              aria-pressed={isSource}
              onKeyDown={(event) => onMoveKeyDown(event, block)}
              className="min-w-0 shrink cursor-grab touch-none rounded-checkbox text-primary focus-visible:-outline-offset-2 active:cursor-grabbing"
            >
              <GripVertical aria-hidden />
            </Button>
          )}
          {onAction && (
            <div className="min-w-0 shrink group-focus-within/block:opacity-100 group-hover/block:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:hover)]:opacity-0">
              <ProgramBlockMenu
                block={block}
                onAction={onAction}
                size={controlSize}
              />
            </div>
          )}
        </div>
      )}
    </article>
  )
}
