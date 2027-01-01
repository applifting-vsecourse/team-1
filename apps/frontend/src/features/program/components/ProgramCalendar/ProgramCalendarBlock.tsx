import { useId, type KeyboardEvent } from "react"
import { useDraggable } from "@dnd-kit/core"
import { GripVertical } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

import type { ProgramBlock } from "@/features/program/api/program"
import { toMinutes } from "@/features/program/lib/calendar"
import { timeRange } from "@/features/program/lib/days"

import { ProgramBlockMenu, type OnBlockAction } from "./ProgramBlockMenu"
import type { SelectProgramBlock } from "./ProgramCalendarOverflow"

// Figma: Úchyt na levé hraně a tooltip · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-66680
export function ProgramCalendarBlock({
  block,
  column,
  columns,
  gridRow,
  onSelect,
  onMoveKeyDown,
  onAction,
  movingBlockId,
  isHighlighted,
  isSource,
}: {
  block: ProgramBlock
  column: number
  columns: number
  onAction?: OnBlockAction
  onMoveKeyDown?: (event: KeyboardEvent<HTMLButtonElement>, block: ProgramBlock) => void
  movingBlockId?: string
  isHighlighted: boolean
  isSource: boolean
  gridRow: string
  onSelect: SelectProgramBlock
}) {
  const { t } = useTranslation("program")
  const isSaving = movingBlockId !== undefined
  const isMoving = movingBlockId === block.id
  const { attributes, listeners, setNodeRef, setActivatorNodeRef } = useDraggable({
    id: block.id,
    disabled: !onMoveKeyDown || isSaving,
  })
  const minutes = toMinutes(block.endTime) - toMinutes(block.startTime)
  const lanes = Math.min(columns, 2)
  const width = columns > 2 ? "(100% - 2rem)" : "100%"
  const details = [timeRange(block), block.place].filter(Boolean).join(" · ")
  const detailsId = useId()
  return (
    <article
      ref={setNodeRef}
      data-moving={isSource}
      data-highlighted={isHighlighted}
      className={cn(
        "group/block relative col-start-1 my-px min-h-control min-w-0 rounded-checkbox border-l-4 border-l-primary bg-wash text-foreground data-[moving=true]:opacity-40",
        isHighlighted && "bg-accent ring-1 ring-primary ring-inset",
      )}
      style={{
        gridRow,
        marginLeft: `calc(${width} * ${column / lanes} + 2px)`,
        width: `calc(${width} / ${lanes} - 4px)`,
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            disabled={isMoving}
            onPointerDown={(event) => {
              if (event.pointerType === "mouse") listeners?.onPointerDown?.(event)
            }}
            aria-label={t("info", { name: block.name })}
            aria-describedby={detailsId}
            className="absolute inset-0 size-full rounded-checkbox p-0 hover:bg-foreground/5 focus-visible:-outline-offset-2"
            onClick={(event) => onSelect(block, event.currentTarget)}
          />
        </TooltipTrigger>
        {!isSource && (
          <TooltipContent
            side="bottom"
            sideOffset={4}
            className="max-w-72 wrap-anywhere"
          >
            {block.name} · {details}
          </TooltipContent>
        )}
      </Tooltip>
      {/* The visible text is cut to fit the tile and hidden from screen readers. */}
      <span
        id={detailsId}
        className="sr-only"
      >
        {details}
      </span>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none relative min-w-0 px-2 py-1",
          onMoveKeyDown &&
            "group-focus-within/block:pl-5 group-hover/block:pl-5 max-lg:pl-5 [@media(pointer:coarse)]:pl-5",
        )}
      >
        <span className="block truncate text-sm leading-tight font-medium">{block.name}</span>
        {minutes >= 60 && (
          <span className="block truncate text-xs text-muted-foreground">{timeRange(block)}</span>
        )}
        {minutes >= 90 && block.place && (
          <span className="block truncate text-xs text-muted-foreground">{block.place}</span>
        )}
      </div>
      {onMoveKeyDown && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          disabled={isSaving}
          data-program-move={block.id}
          aria-label={t("move.label", { name: block.name })}
          aria-pressed={isSource}
          onKeyDown={(event) => onMoveKeyDown(event, block)}
          className="absolute inset-y-0 -left-1 z-10 h-full w-4 cursor-grab touch-none rounded-none rounded-l-checkbox bg-primary text-primary-foreground group-focus-within/block:opacity-100 group-hover/block:opacity-100 not-disabled:not-aria-disabled:hover:bg-primary focus-visible:-outline-offset-2 active:cursor-grabbing not-disabled:not-aria-disabled:active:bg-primary dark:not-disabled:not-aria-disabled:hover:bg-primary [@media(hover:hover)]:opacity-0"
        >
          <GripVertical aria-hidden />
        </Button>
      )}
      {onAction && (
        <div className="absolute right-0 bottom-0 z-10 rounded-checkbox bg-wash group-focus-within/block:opacity-100 group-hover/block:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:hover)]:opacity-0">
          <ProgramBlockMenu
            block={block}
            isDisabled={isMoving}
            onAction={onAction}
            size="icon-xs"
          />
        </div>
      )}
    </article>
  )
}
