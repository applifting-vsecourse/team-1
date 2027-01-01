import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import type { ProgramBlock } from "@/features/program/api/program"
import { useProgramRange, type ProgramRange } from "@/features/program/hooks/useProgramRange"

import { useProgramDrag } from "./hooks/useProgramDrag"
import { timelineLayout } from "./lib/timeline"
import type { OnBlockAction } from "./ProgramBlockMenu"
import type { SelectProgramBlock } from "./ProgramCalendarOverflow"
import { ProgramColumnBlocks } from "./ProgramColumnBlocks"
import { ProgramDayColumn } from "./ProgramDayColumn"
import { ProgramDayHeaders } from "./ProgramDayHeaders"
import type { CopyDayAction } from "./ProgramDayMenu"
import { ProgramDndRegion } from "./ProgramDndRegion"
import { ProgramHourLines } from "./ProgramHourLines"
import { ProgramMovePreview } from "./ProgramMovePreview"
import { ProgramRangePreview } from "./ProgramRangePreview"

export type CalendarProps = {
  term: { startsOn: string; endsOn: string; blocks: ProgramBlock[] }
  onSelect: SelectProgramBlock
  onAction?: OnBlockAction
  copyHighlight?: { date?: string; id: string } | null
  onMove?: (block: ProgramBlock) => void
  onCreate?: (range: ProgramRange) => void
  hasRangeEditor?: boolean
  movingBlockId?: string
  onCopyDay?: CopyDayAction
}

// Design: Figma (Design system) US-66 · O35 Program termínu (calendar) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23263-91745
/**
 * The program of a term as a calendar: a column per day of the term, hours down the side and every
 * block drawn over its time span. Short blocks can truncate their titles; a click on any block
 * opens its details (`onSelect`).
 */
// Figma: Pevné sloupce a souběhy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-66209
// Figma: #660 · Drag selection and cancellation · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-44849
export function ProgramTimeline({
  term,
  onSelect,
  onAction,
  onMove,
  copyHighlight,
  onCreate,
  hasRangeEditor,
  movingBlockId,
  onCopyDay,
}: CalendarProps) {
  const { t } = useTranslation("program")
  const { days, hours, dayLayouts, columns, daysMinWidth, boundaries, line, rows } = timelineLayout(
    term,
    Boolean(onCreate),
  )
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
    drag.preview || movingBlockId ? undefined : onCreate,
  )
  const rangePreview =
    selection.preview?.phase === "released" && !hasRangeEditor ? null : selection.preview
  const conflictNames = drag.conflicts
    .map(({ name, minutes }) => t("move.overlap", { name, count: minutes }))
    .join(" ")
  return (
    <ProgramDndRegion
      isEnabled={Boolean(onMove)}
      drag={drag}
      conflictNames={conflictNames}
    >
      <section
        aria-label={t("calendarLabel")}
        className="scroll-pl-(--time-column) overflow-x-auto rounded-lg border border-border-strong bg-card [--time-column:3rem] md:[--time-column:3.5rem] nested:border-border"
      >
        <div style={{ minWidth: `calc(var(--time-column) + ${String(daysMinWidth)}px)` }}>
          <ProgramDayHeaders
            term={term}
            days={days}
            columns={columns}
            highlightedDay={copyHighlight?.date}
            isMovePending={movingBlockId !== undefined}
            onCopyDay={onCopyDay}
          />
          <div
            ref={grid}
            {...selection.handlers}
            className="relative grid"
            style={{ gridTemplateColumns: columns, gridTemplateRows: rows }}
          >
            <ProgramHourLines
              hours={hours}
              line={line}
            />
            {dayLayouts.map(({ day, ...lanes }, index) => (
              <ProgramDayColumn
                key={day}
                date={day}
                index={index}
                isReadOnly={!onMove || day < term.startsOn || day > term.endsOn}
                previews={
                  <>
                    {rangePreview?.range.date === day && (
                      <ProgramRangePreview preview={rangePreview} />
                    )}
                    {drag.preview?.date === day && (
                      <ProgramMovePreview
                        block={drag.preview}
                        style={drag.previewStyle()}
                        hasConflict={Boolean(conflictNames)}
                      />
                    )}
                  </>
                }
              >
                <ProgramColumnBlocks
                  lanes={lanes}
                  line={line}
                  onSelect={onSelect}
                  onAction={onAction}
                  onMoveKeyDown={onMove && drag.keyDown}
                  highlightedId={copyHighlight?.id}
                  sourceId={drag.preview?.id}
                  movingBlockId={movingBlockId}
                />
              </ProgramDayColumn>
            ))}
          </div>
        </div>
      </section>
    </ProgramDndRegion>
  )
}
