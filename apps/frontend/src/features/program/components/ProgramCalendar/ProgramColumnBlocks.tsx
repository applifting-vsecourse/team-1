import type { KeyboardEvent } from "react"

import type { ProgramBlock } from "@/features/program/api/program"
import { toMinutes, type calendarLanes } from "@/features/program/lib/calendar"

import type { OnBlockAction } from "./ProgramBlockMenu"
import { ProgramCalendarBlock } from "./ProgramCalendarBlock"
import { ProgramCalendarOverflow, type SelectProgramBlock } from "./ProgramCalendarOverflow"

/** The blocks of one day, with the "+N" tiles of those that don't fit side by side. */
export function ProgramColumnBlocks({
  lanes: { visible, overflow },
  line,
  onSelect,
  onAction,
  onMoveKeyDown,
  highlightedId,
  sourceId,
  isSaving,
}: {
  lanes: ReturnType<typeof calendarLanes<ProgramBlock>>
  line: (minutes: number) => number
  onSelect: SelectProgramBlock
  onAction?: OnBlockAction
  onMoveKeyDown?: (event: KeyboardEvent<HTMLButtonElement>, block: ProgramBlock) => void
  highlightedId?: string
  sourceId?: string
  isSaving: boolean
}) {
  return (
    <>
      {visible.map((item) => (
        <ProgramCalendarBlock
          key={item.block.id}
          {...item}
          gridRow={`${line(toMinutes(item.block.startTime))} / ${line(toMinutes(item.block.endTime))}`}
          onSelect={onSelect}
          onAction={onAction}
          onMoveKeyDown={onMoveKeyDown}
          isHighlighted={highlightedId === item.block.id}
          isSaving={isSaving}
          isSource={sourceId === item.block.id}
        />
      ))}
      {overflow.map((group) => (
        <ProgramCalendarOverflow
          key={group.startTime}
          {...group}
          gridRow={`${line(toMinutes(group.startTime))} / ${line(toMinutes(group.endTime))}`}
          onSelect={onSelect}
          onAction={onAction}
          isHighlighted={group.hidden.some(({ id }) => highlightedId === id)}
        />
      ))}
    </>
  )
}
