import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

// Figma: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28424-59379 (mobile 28424-59754, rooms 28424-60033 / 28424-60411)
export function RoomStatusIcon({
  kind,
  name,
  note,
}: {
  kind: "room" | "participant" | "individual"
  name: string
  note?: string | null
}) {
  const { t } = useTranslation("events")
  const trigger = useRef<HTMLButtonElement>(null)
  const isClosingWithEscape = useRef(false)
  const label =
    kind === "individual"
      ? t("roomProposal.individualRequestTrigger", { name })
      : t(
          kind === "room"
            ? "roomAssignmentLock.lockedRoomLabel"
            : "roomAssignmentLock.lockedPersonLabel",
          { name },
        )
  const description = note?.trim() ? note.trim() : label
  return (
    <TooltipProvider>
      <Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button
                ref={trigger}
                onFocus={(event) => {
                  // Returning focus after Escape would immediately reopen the same note.
                  if (isClosingWithEscape.current) event.preventDefault()
                }}
                size="icon-sm"
                variant="ghost"
                tooltip={false}
                type="button"
                aria-label={label}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring print:hidden pointer-coarse:size-10"
              >
                <img
                  alt=""
                  className="size-4 dark:invert"
                  src={kind === "individual" ? "/room-note.svg" : "/room-lock.svg"}
                />
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent className="max-w-[min(20rem,80vw)] wrap-anywhere whitespace-pre-wrap">
            {description}
          </TooltipContent>
        </Tooltip>
        <PopoverContent
          aria-label={label}
          onEscapeKeyDown={() => {
            isClosingWithEscape.current = true
          }}
          onCloseAutoFocus={(event) => {
            if (!isClosingWithEscape.current) return
            event.preventDefault()
            trigger.current?.focus({ preventScroll: true })
            isClosingWithEscape.current = false
          }}
          className="w-72 max-w-[90vw] overflow-auto text-sm wrap-anywhere whitespace-pre-wrap"
        >
          <p className="font-semibold">{label}</p>
          {note?.trim() && <p>{note.trim()}</p>}
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  )
}
