import { CalendarDays, Clock, MapPin, StickyNote } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"

import type { ProgramBlock } from "@/features/program/api/program"
import { formatDay, formatDuration, timeRange } from "@/features/program/lib/days"

import { ProgramBlockDetailRow } from "./ProgramBlockDetailRow"

// All about one block of the program: name on top, then day, time, place and note, each on its own row
// with an icon. The organizer also gets edit and delete, the participant only reads.
export function ProgramBlockDetailDialog({
  block,
  onEdit,
  onDelete,
  onClose,
  returnFocus,
}: {
  block: ProgramBlock
  /** Organizer only. */
  onEdit?: () => void
  /** Organizer only. */
  onDelete?: () => void
  onClose: () => void
  returnFocus?: HTMLButtonElement
}) {
  const { t } = useTranslation("program")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          if (!returnFocus?.isConnected || document.activeElement?.closest('[role="dialog"]')) {
            return
          }
          event.preventDefault()
          returnFocus.focus({ preventScroll: true })
        }}
        className="max-h-[90dvh] gap-0 overflow-y-auto bg-card p-0 sm:max-w-130"
      >
        <div className="flex flex-col gap-1 p-6 pr-dialog-close">
          <DialogTitle className="text-lg leading-snug tracking-tight break-words">
            {block.name}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("detailHint")}</DialogDescription>
        </div>
        <dl className="flex flex-col">
          <ProgramBlockDetailRow
            icon={CalendarDays}
            label={t("dayLabel")}
          >
            {formatDay(block.date)}
          </ProgramBlockDetailRow>
          <ProgramBlockDetailRow
            icon={Clock}
            label={t("timeLabel")}
          >
            {timeRange(block)}
            <span className="font-normal text-muted-foreground"> · {formatDuration(block)}</span>
          </ProgramBlockDetailRow>
          {block.place ? (
            <ProgramBlockDetailRow
              icon={MapPin}
              label={t("placeLabel")}
            >
              {block.place}
            </ProgramBlockDetailRow>
          ) : null}
          {block.description ? (
            <ProgramBlockDetailRow
              icon={StickyNote}
              label={t("descriptionLabel")}
            >
              <span className="font-normal whitespace-pre-line text-muted-foreground">
                {block.description}
              </span>
            </ProgramBlockDetailRow>
          ) : null}
        </dl>
        {onEdit && onDelete ? (
          <DialogFooter className="gap-3 border-t p-6 sm:items-center">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
              onClick={onDelete}
            >
              {t("delete")}
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={onEdit}
            >
              {t("edit")}
            </Button>
          </DialogFooter>
        ) : (
          <div className="border-t" />
        )}
      </DialogContent>
    </Dialog>
  )
}
