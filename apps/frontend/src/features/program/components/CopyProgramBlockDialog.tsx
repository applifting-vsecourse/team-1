import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termDatesLine } from "@/lib/term-label"

import {
  createProgramBlock,
  type ProgramBlock,
  type TermProgram,
} from "@/features/program/api/program"
import { overlapping } from "@/features/program/lib/calendar"
import { daysOfTerm, formatDay, timeRange } from "@/features/program/lib/days"

// Figma (Design system v2): Kopírovat blok · desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-6317
// Figma (Design system v2): Kopírovat blok · mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27775-9762
export function CopyProgramBlockDialog({
  eventId,
  block,
  source,
  terms,
  onClose,
  onCloseAutoFocus,
  onCopied,
}: {
  eventId: string
  block: ProgramBlock
  source: TermProgram
  terms: TermProgram[]
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
  onCopied: (termId: string, day: string, id: string) => Promise<void>
}) {
  const { t } = useTranslation("program")
  const [targetId, setTargetId] = useState(source.termId)
  const [selectedDate, setSelectedDate] = useState(block.date)
  const target = terms.find((item) => item.termId === targetId) ?? source
  const days = daysOfTerm(target)
  const date = days.includes(selectedDate) ? selectedDate : target.startsOn
  const conflicts = overlapping(target.blocks, { ...block, date })
  const mutation = useMutation({
    mutationFn: () =>
      createProgramBlock(
        eventId,
        target.termId,
        {
          date,
          name: block.name,
          startTime: block.startTime,
          endTime: block.endTime,
          place: block.place ?? "",
          description: block.description ?? "",
        },
      ),
    onSuccess: ({ id }) => onCopied(target.termId, date, id),
  })
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        aria-describedby={undefined}
        closeButtonDisabled={mutation.isPending}
        className="max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:gap-4 max-sm:rounded-b-none sm:top-20 sm:max-h-[calc(100dvh-6rem)] sm:max-w-140 sm:translate-y-0 max-sm:[&>[data-slot=dialog-close]]:top-10"
      >
        <div
          aria-hidden
          className="mx-auto h-1 w-10 rounded-full bg-border sm:hidden"
        />
        <DialogHeader>
          <DialogTitle>{t("blockCopy.title")}</DialogTitle>
        </DialogHeader>
        <dl className="space-y-1 rounded-lg bg-accent p-4">
          <dt className="text-xs text-muted-foreground">{t("blockCopy.block")}</dt>
          <dd>{[block.name, timeRange(block), block.place].filter(Boolean).join(" · ")}</dd>
        </dl>
        <div className="grid gap-4">
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="block-copy-term">{t("copy.target")}</Label>
            <Select
              value={target.termId}
              disabled={mutation.isPending}
              onValueChange={(id) => {
                setTargetId(id)
                setSelectedDate("")
              }}
            >
              <SelectTrigger
                id="block-copy-term"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {terms.map((item) => (
                  <SelectItem
                    key={item.termId}
                    value={item.termId}
                  >
                    {termDatesLine({ ...item, name: item.termName })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="block-copy-day">{t("blockCopy.day")}</Label>
            <Select
              value={date}
              disabled={mutation.isPending}
              onValueChange={setSelectedDate}
            >
              <SelectTrigger
                id="block-copy-day"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {days.map((day) => (
                  <SelectItem
                    key={day}
                    value={day}
                  >
                    {formatDay(day, "short")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {conflicts.length > 0 && (
          <Alert variant="warning">
            <TriangleAlert aria-hidden />
            <AlertTitle>
              {conflicts
                .map((item) => t("blockCopy.conflict", { name: item.name, time: timeRange(item) }))
                .join(" ")}
            </AlertTitle>
            <AlertDescription>{t("blockCopy.hint")}</AlertDescription>
          </Alert>
        )}
        {mutation.isError && (
          <ErrorState
            title={t("blockCopy.failed")}
            error={mutation.error}
          />
        )}
        <DialogFooter className="sm:*:flex-none">
          <Button
            variant="outline"
            size="lg"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            {t("blockCopy.cancel")}
          </Button>
          <PendingButton
            size="lg"
            isPending={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {t("blockCopy.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
