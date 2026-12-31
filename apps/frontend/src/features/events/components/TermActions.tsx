import { MoreHorizontal } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { termTitle } from "@/lib/term-label"

import type { EventTerm } from "@/features/events/api/terms"

// The shared menu items are 32 px high: a finger needs 44.
const touchTarget = "max-md:min-h-control"

export function TermActions({
  term,
  onAction,
  isMobile = false,
}: {
  term: EventTerm
  onAction: (kind: "edit" | "duplicate" | "cancel", term: EventTerm) => void
  isMobile?: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={isMobile ? "icon-lg" : "icon-sm"}
          disabled={Boolean(term.cancelledAt)}
          aria-label={t("terms.actions", { name: termTitle(term) })}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          className={touchTarget}
          onSelect={() => onAction("edit", term)}
        >
          {t("terms.edit")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className={touchTarget}
          onSelect={() => onAction("duplicate", term)}
        >
          {t("terms.batch.duplicate")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className={touchTarget}
          variant="destructive"
          onSelect={() => onAction("cancel", term)}
        >
          {t("terms.cancel")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
