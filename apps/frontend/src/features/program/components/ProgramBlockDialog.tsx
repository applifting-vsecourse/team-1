import { useRef } from "react"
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
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"
import { cn } from "@/lib/utils"

import type { ProgramBlock, ProgramBlockInput, TermProgram } from "@/features/program/api/program"
import { ProgramBlockFields } from "@/features/program/components/ProgramBlockDialog/ProgramBlockFields"
import { ProgramBlockOptions } from "@/features/program/components/ProgramBlockDialog/ProgramBlockOptions"
import { useProgramBlockForm } from "@/features/program/components/ProgramBlockDialog/useProgramBlockForm"
import { timeRange } from "@/features/program/lib/days"

// Add or edit a block of the program of a term: day (only the days of the term), time from–to, name
// (required), place and description. A change shows to the participants at once.
// Overlap warning: X25e · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23390-121032
// Design: Figma (Design system v2) · X25 Přidat blok / X25a Upravit blok / X25b Chyby u polí /
// X25c Den mimo termín · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23264-91877
// Figma: #660 · Prefilled form · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-45136
// Figma: #660 · Overlap warning · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-45776
export function ProgramBlockDialog({
  eventId,
  term,
  block,
  defaultDate,
  defaultTimes,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  term: TermProgram
  /** Present when editing. */
  block?: ProgramBlock
  /** The day a new block starts on. */
  defaultDate: string
  defaultTimes?: Pick<ProgramBlockInput, "startTime" | "endTime">
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t } = useTranslation("program")
  const nameInput = useRef<HTMLInputElement>(null)
  const {
    form,
    submit,
    options,
    isOptionsOpen,
    setOptionsOpen,
    clashes,
    isPending,
    updateEndTime,
    error,
  } = useProgramBlockForm({ eventId, term, block, defaultDate, defaultTimes, onClose })
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="bg-card p-4 sm:max-w-140 sm:p-6"
        onOpenAutoFocus={(event) => {
          if (defaultTimes && nameInput.current) {
            event.preventDefault()
            nameInput.current.focus()
          }
        }}
      >
        <DialogTitle>{t(block ? "editTitle" : "addTitle")}</DialogTitle>
        <DialogDescription>{t(block ? "hintEdit" : "hintAdd")}</DialogDescription>
        <Form {...form}>
          <form
            noValidate
            className="flex min-w-0 flex-col gap-3"
            onSubmit={(event) => {
              void submit(event)
            }}
          >
            <fieldset
              disabled={isPending}
              className={cn("flex min-w-0 flex-col", defaultTimes ? "gap-4" : "gap-3 px-1 py-1")}
            >
              <ProgramBlockFields
                nameInput={nameInput}
                options={options}
                hasDefaultTimes={Boolean(defaultTimes)}
                updateEndTime={updateEndTime}
              />
              <ProgramBlockOptions
                isOptionsOpen={isOptionsOpen}
                setOptionsOpen={setOptionsOpen}
                hasDefaultTimes={Boolean(defaultTimes)}
              />
              {clashes.length > 0 && (
                <Alert
                  variant="warning"
                  className="max-h-32 shrink-0 overflow-y-auto"
                >
                  <TriangleAlert />
                  <AlertTitle className="text-base font-semibold">
                    {t(clashes.length === 1 ? "overlapWarningSingle" : "overlapWarningMultiple", {
                      blocks: clashes
                        .map((item) =>
                          t("overlapBlock", {
                            name: item.name,
                            time: timeRange(item),
                          }),
                        )
                        .join(", "),
                    })}
                  </AlertTitle>
                  <AlertDescription className="text-foreground">
                    {t("overlapWarningHint")}
                  </AlertDescription>
                </Alert>
              )}
              <p className="text-xs text-muted-foreground">* {t("required")}</p>
            </fieldset>
            {error ? (
              <ErrorState
                title={t("saveFailed")}
                error={error}
              />
            ) : null}
            <DialogFooter
              className={cn(
                "bg-card sm:items-center",
                defaultTimes ? "gap-3 sm:*:flex-none" : "gap-2 border-t pt-3",
              )}
            >
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isPending}
                >
                  {t(defaultTimes ? "cancelCreation" : "cancel")}
                </Button>
              </DialogClose>
              <PendingButton
                isPending={isPending}
                type="submit"
                size="lg"
              >
                {t(block ? "save" : "add")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
