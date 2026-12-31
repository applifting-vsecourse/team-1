import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  createProgramBlock,
  type ProgramBlock,
  type TermProgram,
} from "@/features/program/api/program"
import { overlapping } from "@/features/program/lib/calendar"
import { daysOfTerm, timeRange } from "@/features/program/lib/days"

import { CopyBlockTargetFields } from "./CopyBlockTargetFields"

// Figma: Kopírovat blok · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-60897
// Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-61002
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
      createProgramBlock(eventId, target.termId, {
        date,
        name: block.name,
        startTime: block.startTime,
        endTime: block.endTime,
        place: block.place ?? "",
        description: block.description ?? "",
      }),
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
        className="gap-4 sm:max-w-140 sm:gap-5"
      >
        <DialogHeader className="min-h-control justify-center">
          <DialogTitle>{t("blockCopy.title")}</DialogTitle>
        </DialogHeader>
        <dl className="space-y-1 rounded-lg bg-wash p-4">
          <dt className="text-xs text-muted-foreground">{t("blockCopy.block")}</dt>
          <dd>{[block.name, timeRange(block), block.place].filter(Boolean).join(" · ")}</dd>
        </dl>
        <CopyBlockTargetFields
          terms={terms}
          termId={target.termId}
          days={days}
          date={date}
          isDisabled={mutation.isPending}
          onTermChange={(id) => {
            setTargetId(id)
            setSelectedDate("")
          }}
          onDateChange={setSelectedDate}
        />
        {conflicts.length > 0 && (
          <Alert variant="warning">
            <TriangleAlert aria-hidden />
            <AlertTitle>
              {conflicts
                .map((item) => t("blockCopy.conflict", { name: item.name, time: timeRange(item) }))
                .join(" ")}
            </AlertTitle>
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
