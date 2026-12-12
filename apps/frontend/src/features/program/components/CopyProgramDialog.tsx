import { useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { CopyStrategy } from "@/components/molecules/CopyStrategy"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  copyProgram,
  type ProgramCopyResult,
  type ProgramCopyStrategy,
  type TermProgram,
} from "@/features/program/api/program"
import { copyDayOverview, previewCopy } from "@/features/program/lib/copy"

import { CopyProgramPreview } from "./CopyProgramPreview"
import { CopyProgramTerms } from "./CopyProgramTerms"

// Figma: #1112 · Přehled po dnech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-59983
// Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-60350
// Figma: Zkopírovat program · přidat · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-291990
// Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-292295
// Nahradit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-292493
// Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-292791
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
  const { t } = useTranslation("program")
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
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-6 sm:max-w-140"
        closeButtonDisabled={mutation.isPending}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          cancelRef.current?.focus()
        }}
      >
        <DialogHeader className="min-h-control justify-center">
          <DialogTitle>{t("copy.title")}</DialogTitle>
        </DialogHeader>
        <CopyProgramTerms
          candidates={candidates}
          source={source}
          target={target}
          isDisabled={mutation.isPending}
          onSourceChange={(id) => {
            setSourceId(id)
            mutation.reset()
          }}
        />
        {plan && hasTargetBlocks ? (
          <section aria-labelledby="copy-program-strategy">
            <h3
              id="copy-program-strategy"
              className="text-base font-semibold"
            >
              {t("copy.strategy")}
            </h3>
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
          </section>
        ) : null}
        {plan && source ? (
          <CopyProgramPreview
            key={source.termId}
            plan={plan}
            days={copyDayOverview(source, target, plan)}
            sourceCount={source.blocks.length}
            targetCount={target.blocks.length}
            isReplacing={isReplacing}
          />
        ) : null}
        {mutation.isError ? (
          <ErrorState
            title={t("copy.failed")}
            error={mutation.error}
          />
        ) : null}
        <DialogFooter className="[&>button[data-size=lg]]:min-h-12">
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
