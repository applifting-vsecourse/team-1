import { Ban, MoreHorizontal, Pencil } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { termTitle } from "@/lib/term-label"

import type { EventTerm } from "@/features/events/api/terms"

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
        <DropdownMenuItem onSelect={() => onAction("edit", term)}>
          <Pencil aria-hidden />
          {t("terms.edit")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction("duplicate", term)}>
          {t("terms.batch.duplicate")}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => onAction("cancel", term)}
        >
          <Ban aria-hidden />
          {t("terms.cancel")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
