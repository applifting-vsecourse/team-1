import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type TeamBedActions = {
  onMove: () => void
  onRemove: () => void
}

export function TeamBedMenu({ name, onMove, onRemove }: TeamBedActions & { name: string }) {
  const { t } = useTranslation("events")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("roomAssignments.teamMenu", { name })}
          className="shrink-0 print:hidden"
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onMove}>{t("roomAssignments.move")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onRemove}>{t("roomAssignments.teamRemove")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
