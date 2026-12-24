import { useRef, useState, type PointerEventHandler } from "react"
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

// Figma (Design system v2): #957 Nabídka úchytu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-253903
export function CostCategoryMoveMenu({
  name,
  isBlocked,
  onPointerDown,
  moveUp,
  moveDown,
}: {
  name: string
  isBlocked: boolean
  onPointerDown?: PointerEventHandler<HTMLButtonElement>
  moveUp?: () => void
  moveDown?: () => void
}) {
  const { t } = useTranslation("economics")
  const [isOpen, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const label = t("categories.move", { name })

  return (
    <DropdownMenu
      modal={false}
      open={isOpen}
      onOpenChange={setOpen}
    >
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          size="icon"
          className="size-9 shrink-0 cursor-grab touch-none text-muted-foreground active:cursor-grabbing data-[state=open]:bg-secondary"
          aria-label={label}
          title={label}
          aria-disabled={isBlocked}
          onPointerDown={(event) => {
            if (!isBlocked) onPointerDown?.(event)
            // Radix normally opens on pointer down. Wait for a click so a press can start a drag.
            event.preventDefault()
          }}
          onClick={() => {
            if (!isBlocked) setOpen(!isOpen)
          }}
          onKeyDown={(event) => {
            if (isBlocked && [" ", "Enter", "ArrowDown"].includes(event.key)) event.preventDefault()
          }}
        >
          <GripVertical aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-50"
        // The handle toggles itself; closing on its press would let the click open the menu again.
        onInteractOutside={(event) => {
          if (trigger.current?.contains(event.target as Node)) event.preventDefault()
        }}
      >
        <DropdownMenuItem
          className="min-h-control px-3"
          disabled={!moveUp || isBlocked}
          onSelect={moveUp}
        >
          <ArrowUp
            className="size-5"
            aria-hidden
          />
          {t("categories.moveUp")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-control px-3"
          disabled={!moveDown || isBlocked}
          onSelect={moveDown}
        >
          <ArrowDown
            className="size-5"
            aria-hidden
          />
          {t("categories.moveDown")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
