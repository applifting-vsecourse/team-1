import { useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { CopyStrategy } from "@/components/molecules/CopyStrategy"
import { DialogSummary, DialogSummaryItem } from "@/components/molecules/DialogSummary"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termDates, termDatesLine } from "@/lib/term-label"

import {
  copyProgram,
  type ProgramCopyResult,
  type ProgramCopyStrategy,
  type TermProgram,
} from "@/features/program/api/program"
import { previewCopy } from "@/features/program/lib/copy"

const named = (term: TermProgram) => ({ ...term, name: term.termName })

// Figma: #621 Zkopírovat program · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28041-16172
// Add (28041-17269, mobile 28041-17737), replace (28041-18058, mobile 28041-18821), empty target mobile (28041-16926).
export function CopyProgramDialog({
  eventId,
  target,
  sourceTerms,
  onClose,
  onCopied,
}: {
  eventId: string
  target: TermProgram
  /** The other terms of the event. */
  sourceTerms: TermProgram[]
  onClose: () => void
  onCopied: (result: ProgramCopyResult, strategy: ProgramCopyStrategy) => Promise<void>
}) {
  const { t, i18n } = useTranslation("program")
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [sourceId, setSourceId] = useState("")
  const [strategy, setStrategy] = useState<ProgramCopyStrategy>("ADD")
  const candidates = sourceTerms.filter((item) => item.blocks.length > 0)
  const source = candidates.find((item) => item.termId === sourceId)
  const hasTargetBlocks = target.blocks.length > 0
  const isReplacing = hasTargetBlocks && strategy === "REPLACE"
  const effective: ProgramCopyStrategy = hasTargetBlocks ? strategy : "ADD"
  const plan = source ? previewCopy(source, target, isReplacing ? [] : target.blocks) : null
  const mutation = useMutation({
    mutationFn: () => copyProgram(eventId, target.termId, sourceId, effective),
    onSuccess: async (result) => {
      await onCopied(result, effective)
      onClose()
    },
  })
  const count = plan?.copies.length ?? 0
  const resultCount = count + (isReplacing ? 0 : target.blocks.length)
  const hasDistinctResultCount = Boolean(source && source.blocks.length !== resultCount)
  const list = new Intl.ListFormat(i18n.language, { type: "conjunction" })
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className="sm:max-w-160"
        closeButtonDisabled={mutation.isPending}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          cancelRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("copy.title")}</DialogTitle>
        </DialogHeader>
        <div className="flex min-w-0 flex-col gap-4">
          {candidates.length === 0 ? (
            <Alert>
              <AlertTitle>{t("copy.noSourceTitle")}</AlertTitle>
              <AlertDescription className="text-foreground">
                {t("copy.noSourceBody")}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="copy-program-source">{t("copy.source")}</Label>
              <Select
                value={sourceId}
                disabled={mutation.isPending}
                onValueChange={(id) => {
                  setSourceId(id)
                  mutation.reset()
                }}
              >
                <SelectTrigger
                  id="copy-program-source"
                  className="w-full min-w-0 bg-card"
                >
                  <SelectValue placeholder={t("copy.sourcePlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((item) => (
                    <SelectItem
                      key={item.termId}
                      value={item.termId}
                    >
                      {termDatesLine(named(item))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {plan && source ? (
            <>
              <DialogSummary>
                <DialogSummaryItem
                  label={t("copy.sourceHeading")}
                  note={hasTargetBlocks && !isReplacing ? t("copy.dayRule") : undefined}
                >
                  {t("copy.blocks", { count: source.blocks.length })}
                </DialogSummaryItem>
                <DialogSummaryItem label={t("copy.targetHeading")}>
                  {termDates(target)} ·{" "}
                  {hasTargetBlocks
                    ? t("copy.blocks", { count: target.blocks.length })
                    : t("copy.targetEmpty")}
                </DialogSummaryItem>
              </DialogSummary>
              {hasTargetBlocks ? (
                <CopyStrategy
                  label={t("copy.strategy")}
                  add={t("copy.strategyAdd")}
                  replace={t("copy.strategyReplace")}
                  value={strategy}
                  onChange={(option) => {
                    setStrategy(option)
                    mutation.reset()
                  }}
                  disabled={mutation.isPending}
                />
              ) : null}
              {hasTargetBlocks || hasDistinctResultCount || plan.overlaps.length > 0 ? (
                <Alert
                  role="status"
                  variant={isReplacing ? "destructive" : "default"}
                >
                  <AlertTitle
                    className={
                      isReplacing
                        ? "font-semibold text-field-error"
                        : hasTargetBlocks
                          ? "font-semibold"
                          : "text-muted-foreground"
                    }
                  >
                    {t(
                      isReplacing
                        ? "copy.replaceHeading"
                        : hasTargetBlocks
                          ? "copy.addHeading"
                          : "copy.afterCopy",
                    )}
                  </AlertTitle>
                  <AlertDescription className="text-base text-foreground">
                    {isReplacing ? <div>{t("copy.replaceWarning")}</div> : null}
                    {hasDistinctResultCount ? (
                      <div>
                        {hasTargetBlocks ? `${t("copy.afterCopy")} · ` : ""}
                        {t("copy.blocks", { count: resultCount })}
                      </div>
                    ) : null}
                    {plan.skipped > 0 ? (
                      <div>
                        {t("copy.skippedBlocks", { count: plan.skipped })}
                        {plan.skippedDays.length > 0
                          ? ` (${t("copy.skippedDetail", {
                              count: plan.skippedDays.length,
                              days: list.format(
                                plan.skippedDays.map((day) => t("copy.dayNumber", { day })),
                              ),
                            })})`
                          : null}
                      </div>
                    ) : null}
                    {plan.overlaps.length > 0 ? (
                      <div>
                        {t("copy.timeOverlaps", { count: plan.overlaps.length })}
                        {" ("}
                        {plan.overlaps
                          .map(({ first, second }) => t("copy.overlapPair", { first, second }))
                          .join(", ")}
                        {")"}
                      </div>
                    ) : null}
                    {count === 0 ? <div>{t("copy.nothingToCopy")}</div> : null}
                  </AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
        </div>
        {mutation.isError ? (
          <ErrorState
            title={t("copy.failed")}
            error={mutation.error}
          />
        ) : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button
              variant="outline"
              size="lg"
              ref={cancelRef}
              disabled={mutation.isPending}
            >
              {t("copy.cancel")}
            </Button>
          </DialogClose>
          <PendingButton
            isPending={mutation.isPending}
            size="lg"
            variant={isReplacing ? "destructive" : "default"}
            className="sm:w-auto"
            disabled={!plan || count === 0 || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isError
              ? t("copy.retry")
              : isReplacing
                ? t("copy.replaceConfirm")
                : t("copy.title")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
