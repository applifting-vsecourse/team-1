import { useRef } from "react"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { ProgramBlock } from "@/features/program/api/program"

export type BlockAction = "edit" | "copy" | "delete"
export type OnBlockAction = (
  action: BlockAction,
  block: ProgramBlock,
  trigger: HTMLButtonElement,
) => void

// Figma (Design system v2): Menu bloku · desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-5979
// Figma (Design system v2): Menu bloku · mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27775-9538
export function ProgramBlockMenu({
  block,
  isDisabled,
  onAction,
  size = "icon-lg",
}: {
  block: ProgramBlock
  isDisabled: boolean
  onAction: OnBlockAction
  size?: "icon-xs" | "icon-sm" | "icon-lg"
}) {
  const { t } = useTranslation("program")
  const trigger = useRef<HTMLButtonElement>(null)
  const selectedAction = useRef<BlockAction | null>(null)

  const select = (action: BlockAction) => {
    selectedAction.current = action
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        asChild
        disabled={isDisabled}
      >
        <Button
          ref={trigger}
          type="button"
          variant="ghost"
          size={size}
          className={
            size !== "icon-lg" ? "rounded-checkbox focus-visible:-outline-offset-2" : undefined
          }
          aria-label={t("blockCopy.actions", { name: block.name })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-50 [&_[role=menuitem]]:min-h-10"
        onCloseAutoFocus={(event) => {
          const action = selectedAction.current
          selectedAction.current = null
          if (!action || !trigger.current) return
          event.preventDefault()
          // Let Radix finish closing the menu before the dialog takes over focus.
          onAction(action, block, trigger.current)
        }}
      >
        <DropdownMenuItem onSelect={() => select("edit")}>{t("editTitle")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => select("copy")}>{t("blockCopy.title")}</DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => select("delete")}
        >
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
