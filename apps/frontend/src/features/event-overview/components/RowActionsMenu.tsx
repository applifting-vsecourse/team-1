import { useRef } from "react"
import { Ellipsis } from "lucide-react"

import {
  rowMenuDeleteClassName,
  rowMenuItemClassName,
} from "@/components/molecules/rowMenuClassNames"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export type RowAction = { label: string; onSelect: (trigger: HTMLElement) => void }

// Figma (Design system v2): #1207 Detail přihlášky · otevřené menu ⋯ u termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-102565 (360 px: node-id=28384-103090)
export function RowActionsMenu({
  label,
  actions,
  destructive,
}: {
  label: string
  actions: RowAction[]
  destructive?: RowAction
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const selected = useRef<RowAction | null>(null)
  if (actions.length === 0 && !destructive) return null

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          type="button"
          variant="ghost"
          size="icon-sm"
          // A long name would run the tooltip off a phone screen.
          tooltipClassName="max-w-[calc(100vw-2rem)] wrap-anywhere"
          aria-label={label}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-40"
        onCloseAutoFocus={(event) => {
          const action = selected.current
          selected.current = null
          if (!action || !trigger.current) return
          // Let Radix finish closing the menu before the dialog takes over focus.
          event.preventDefault()
          action.onSelect(trigger.current)
        }}
      >
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.label}
            className={cn(rowMenuItemClassName, "max-md:min-h-control")}
            onSelect={() => {
              selected.current = action
            }}
          >
            {action.label}
          </DropdownMenuItem>
        ))}
        {destructive && actions.length > 0 ? <DropdownMenuSeparator /> : null}
        {destructive ? (
          <DropdownMenuItem
            variant="destructive"
            className={cn(rowMenuDeleteClassName, "max-md:min-h-control")}
            onSelect={() => {
              selected.current = destructive
            }}
          >
            {destructive.label}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
