import { useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

import type { ProgramBlock } from "@/features/program/api/program"
import { formatDayHeader, timeRange } from "@/features/program/lib/days"

import { ProgramBlockMenu, type OnBlockAction } from "./ProgramBlockMenu"

export type SelectProgramBlock = (block: ProgramBlock, trigger?: HTMLButtonElement) => void

// Figma: Souběžné bloky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-66209
export function ProgramCalendarOverflow({
  hidden,
  blocks,
  gridRow,
  startTime,
  endTime,
  onSelect,
  onAction,
  movingBlockId,
  isHighlighted,
}: {
  hidden: ProgramBlock[]
  blocks: ProgramBlock[]
  gridRow: string
  startTime: string
  endTime: string
  onSelect: SelectProgramBlock
  onAction?: OnBlockAction
  movingBlockId?: string
  isHighlighted: boolean
}) {
  const { t } = useTranslation("program")
  const [isOpen, setIsOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const endingForDialog = useRef(false)
  const heading = useId()
  const day = formatDayHeader(hidden[0]!.date)
  const time = timeRange({ startTime, endTime })

  function runFromPopover(callback: (button: HTMLButtonElement) => void) {
    if (!trigger.current) return
    endingForDialog.current = true
    setIsOpen(false)
    callback(trigger.current)
  }

  return (
    <Popover
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <PopoverTrigger asChild>
        <Button
          ref={trigger}
          type="button"
          variant="outline"
          data-highlighted={isHighlighted}
          data-program-hidden={hidden.map(({ id }) => id).join(" ")}
          className={cn(
            "col-start-1 my-px mr-0.5 h-auto min-h-8 w-8 items-start justify-self-end rounded-checkbox px-0 pt-1.5 text-xs focus-visible:-outline-offset-2",
            isHighlighted && "bg-accent ring-1 ring-primary ring-inset",
          )}
          style={{ gridRow }}
          aria-label={t("overflow.more", { count: hidden.length, time, date: day.date })}
        >
          +{hidden.length}
        </Button>
      </PopoverTrigger>
      {/* Unmount the popover when opening a dialog so only the dialog handles Escape. */}
      {isOpen && (
        <PopoverContent
          side="right"
          align="start"
          aria-labelledby={heading}
          className="max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-2rem)] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            if (endingForDialog.current) event.preventDefault()
            endingForDialog.current = false
          }}
        >
          <h3
            id={heading}
            className="text-sm font-semibold"
          >
            {day.weekday} {day.date} · {time}
          </h3>
          <p className="text-xs text-muted-foreground">
            {t("overflow.concurrent", { count: blocks.length })}
          </p>
          <ul className="mt-3 space-y-2">
            {blocks.map((block) => (
              <li
                key={block.id}
                className="flex items-center gap-1 border-l-2 border-primary pl-2"
              >
                <Button
                  variant="ghost"
                  disabled={movingBlockId === block.id}
                  className="h-auto min-w-0 flex-1 flex-col items-start gap-0 px-1 text-left whitespace-normal"
                  onClick={() => runFromPopover((button) => onSelect(block, button))}
                >
                  <span className="wrap-anywhere">{block.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {timeRange(block)}
                    {block.place && ` · ${block.place}`}
                  </span>
                </Button>
                {onAction && (
                  <ProgramBlockMenu
                    block={block}
                    isDisabled={movingBlockId === block.id}
                    size="icon-sm"
                    onAction={(action) =>
                      runFromPopover((button) => onAction(action, block, button))
                    }
                  />
                )}
              </li>
            ))}
          </ul>
        </PopoverContent>
      )}
    </Popover>
  )
}
