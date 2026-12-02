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
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formatDate } from "@/lib/date"
import { termDatesLine, termName } from "@/lib/term-label"

import {
  copyProgramDay,
  type ProgramCopyStrategy,
  type TermProgram,
} from "@/features/program/api/program"
import { overlapping, trackedOverlaps } from "@/features/program/lib/calendar"
import { daysOfTerm, formatDayHeader } from "@/features/program/lib/days"

const shortDate = (day: string) => `${formatDayHeader(day).weekday} ${formatDate(day)}`

// Figma v2: Cílový den bez bloků · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27773-125967 (360 px: 27775-8778)
// Cílový den s bloky a překryvem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27773-126117 (360 px: 27775-9043)
export function CopyProgramDayDialog({
  eventId,
  source,
  sourceDate,
  terms,
  returnFocus,
  onClose,
  onCopied,
}: {
  eventId: string
  source: TermProgram
  sourceDate: string
  terms: TermProgram[]
  returnFocus: HTMLButtonElement
  onClose: () => void
  onCopied: (termId: string, day: string) => void
}) {
  const { t } = useTranslation("program")
  const targetDays = (term: TermProgram) =>
    daysOfTerm(term).filter((day) => term.termId !== source.termId || day !== sourceDate)
  const targets = terms.filter(
    (term) => term.termId !== source.termId || term.startsOn !== term.endsOn,
  )
  const [targetId, setTargetId] = useState(source.termId)
  const [selectedDay, setSelectedDay] = useState("")
  const [strategy, setStrategy] = useState<ProgramCopyStrategy>("ADD")
  const target = targets.find((term) => term.termId === targetId) ?? targets[0]
  const days = target ? targetDays(target) : []
  const day = days.includes(selectedDay) ? selectedDay : days[0]
  const sourceBlocks = source.blocks.filter((block) => block.date === sourceDate)
  const existing = target?.blocks.filter((block) => block.date === day) ?? []
  const isReplacing = existing.length > 0 && strategy === "REPLACE"
  const overlapsExisting =
    isReplacing || !day
      ? 0
      : sourceBlocks.filter((block) => overlapping(existing, { ...block, date: day }).length > 0)
          .length
  const overlapsSource = trackedOverlaps(
    sourceBlocks,
    new Set(sourceBlocks.map((block) => block.id)),
  ).length
  const mutation = useMutation({
    mutationFn: (destination: { termId: string; day: string }) =>
      copyProgramDay(eventId, destination.termId, {
        sourceTermId: source.termId,
        sourceDate,
        targetDate: destination.day,
        strategy: isReplacing ? "REPLACE" : "ADD",
      }),
    onSuccess: (_result, destination) => onCopied(destination.termId, destination.day),
  })

  const sourceLabel = [
    shortDate(sourceDate),
    termName({ name: source.termName }),
    t("copyDay.blockCount", { count: sourceBlocks.length }),
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        closeButtonDisabled={mutation.isPending}
        onCloseAutoFocus={(event) => {
          if (returnFocus.isConnected) {
            event.preventDefault()
            returnFocus.focus()
          }
        }}
        className="gap-4 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none max-sm:shadow-none sm:top-[calc(var(--dialog-viewport-top,0px)+min(4.5rem,8dvh))] sm:max-w-140 sm:translate-y-0 sm:gap-5 max-sm:[&_[data-slot=dialog-close]]:top-11"
      >
        <div
          aria-hidden="true"
          className="mx-auto h-1 w-10 rounded-full bg-border sm:hidden"
        />
        <DialogHeader className="min-h-control justify-center">
          <DialogTitle className="max-sm:text-xl">{t("copyDay.title")}</DialogTitle>
        </DialogHeader>
        <dl className="space-y-2 rounded-lg bg-wash px-4 py-3">
          <dt className="text-sm text-muted-foreground">{t("copyDay.source")}</dt>
          <dd>{sourceLabel}</dd>
        </dl>
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="copy-day-term">{t("copy.target")}</Label>
          <Select
            disabled={mutation.isPending}
            value={target?.termId ?? ""}
            onValueChange={(value) => {
              setTargetId(value)
              setSelectedDay("")
              setStrategy("ADD")
            }}
          >
            <SelectTrigger
              id="copy-day-term"
              className="w-full bg-card"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {targets.map((term) => (
                <SelectItem
                  key={term.termId}
                  value={term.termId}
                >
                  {termDatesLine({ ...term, name: term.termName })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="copy-day-date">{t("copyDay.targetDay")}</Label>
          <Select
            disabled={mutation.isPending}
            value={day ?? ""}
            onValueChange={(value) => {
              setSelectedDay(value)
              setStrategy("ADD")
            }}
          >
            <SelectTrigger
              id="copy-day-date"
              className="w-full bg-card"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {days.map((date) => (
                <SelectItem
                  key={date}
                  value={date}
                >
                  {shortDate(date)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {existing.length > 0 && (
          <div className="space-y-2">
            <p
              id="copy-day-strategy"
              className="text-sm font-medium"
            >
              {t("copyDay.strategy", {
                blocks: t("copyDay.blockCount", { count: existing.length }),
              })}
            </p>
            <RadioGroup
              aria-labelledby="copy-day-strategy"
              disabled={mutation.isPending}
              value={strategy}
              onValueChange={(value) => setStrategy(value === "REPLACE" ? "REPLACE" : "ADD")}
            >
              <Label className="min-h-9 font-normal">
                <RadioGroupItem value="ADD" />
                {t("copy.strategyAdd")}
              </Label>
              <Label className="min-h-9 font-normal">
                <RadioGroupItem value="REPLACE" />
                {t("copy.strategyReplace")}
              </Label>
            </RadioGroup>
          </div>
        )}
        {(overlapsExisting > 0 || overlapsSource > 0) && (
          <Alert variant="warning">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>
              {overlapsExisting > 0
                ? t("copyDay.overlaps", { count: overlapsExisting })
                : t("copy.overlapHeading", { count: overlapsSource })}
            </AlertTitle>
            <AlertDescription>{t("copyDay.overlapHint")}</AlertDescription>
          </Alert>
        )}
        {mutation.isError && (
          <ErrorState
            title={t("copy.failed")}
            error={mutation.error}
          />
        )}
        <DialogFooter className="sm:*:flex-none">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
            >
              {t("copyDay.cancel")}
            </Button>
          </DialogClose>
          <PendingButton
            type="button"
            isPending={mutation.isPending}
            disabled={!target || !day || sourceBlocks.length === 0}
            onClick={() => {
              if (target && day) mutation.mutate({ termId: target.termId, day })
            }}
          >
            {t("copyDay.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
