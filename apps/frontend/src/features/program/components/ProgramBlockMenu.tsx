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
export type OnBlockAction = (action: BlockAction, block: ProgramBlock) => void

// Figma: Menu bloku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-5979
export function ProgramBlockMenu({
  block,
  onAction,
}: {
  block: ProgramBlock
  onAction: OnBlockAction
}) {
  const { t } = useTranslation("program")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={t("blockCopy.actions", { name: block.name })}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-50 [&_[role=menuitem]]:min-h-10"
      >
        <DropdownMenuItem onSelect={() => onAction("edit", block)}>
          {t("editTitle")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction("copy", block)}>
          {t("blockCopy.title")}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => onAction("delete", block)}
        >
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
