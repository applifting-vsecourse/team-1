import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { DocumentState } from "@/lib/documents"

/** The less frequent actions with a document: open, return or delete its file, cancel the paper. */
export function DocumentMenu({
  document: { name, upload },
  canCancelPaper,
  onView,
  onReturn,
  onCancelPaper,
  onDelete,
}: {
  document: DocumentState
  canCancelPaper: boolean
  onView: () => void
  onReturn: () => void
  onCancelPaper: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation("documents")
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("organizer.actionsLabel", { name })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-56 [&_[role=menuitem]]:min-h-10"
      >
        {upload ? (
          <DropdownMenuItem onSelect={onView}>{t("organizer.view")}</DropdownMenuItem>
        ) : null}
        {upload?.status === "PENDING_REVIEW" ? (
          <DropdownMenuItem onSelect={onReturn}>{t("organizer.return")}</DropdownMenuItem>
        ) : null}
        {canCancelPaper ? (
          <DropdownMenuItem onSelect={onCancelPaper}>{t("organizer.cancelPaper")}</DropdownMenuItem>
        ) : null}
        {upload ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={onDelete}
            >
              {t("organizer.deleteFile")}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
