import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { termName } from "@/lib/term-label"

import type { TermProgram } from "@/features/program/api/program"

import { CopyDayStrategy } from "./CopyDayStrategy"
import { CopyDayTargetFields } from "./CopyDayTargetFields"
import { useCopyProgramDay } from "./hooks/useCopyProgramDay"
import { shortDate } from "./lib/short-date"

// Figma: Kopírovat program dne · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-60609
// Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-60720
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
  const {
    targets,
    target,
    days,
    day,
    sourceBlocks,
    existing,
    strategy,
    setStrategy,
    overlapsExisting,
    overlapsSource,
    mutation,
    selectTarget,
    selectDay,
  } = useCopyProgramDay({ eventId, source, sourceDate, terms, onCopied })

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
        className="gap-4 sm:max-w-140 sm:gap-5"
      >
        <DialogHeader className="min-h-control justify-center">
          <DialogTitle>{t("copyDay.title")}</DialogTitle>
        </DialogHeader>
        <dl className="space-y-2 rounded-lg bg-wash px-4 py-3">
          <dt className="text-sm text-muted-foreground">{t("copyDay.source")}</dt>
          <dd>{sourceLabel}</dd>
        </dl>
        <CopyDayTargetFields
          targets={targets}
          termId={target?.termId ?? ""}
          days={days}
          day={day ?? ""}
          isDisabled={mutation.isPending}
          onTermChange={selectTarget}
          onDayChange={selectDay}
        />
        {existing.length > 0 && (
          <CopyDayStrategy
            existingCount={existing.length}
            strategy={strategy}
            isDisabled={mutation.isPending}
            onChange={setStrategy}
          />
        )}
        {(overlapsExisting > 0 || overlapsSource > 0) && (
          <Alert variant="warning">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>
              {overlapsExisting > 0
                ? t("copyDay.overlaps", { count: overlapsExisting })
                : t("copy.overlapHeading", { count: overlapsSource })}
            </AlertTitle>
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
              size="lg"
              variant="outline"
              disabled={mutation.isPending}
            >
              {t("copyDay.cancel")}
            </Button>
          </DialogClose>
          <PendingButton
            type="button"
            size="lg"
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
