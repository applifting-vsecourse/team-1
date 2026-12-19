import { useId } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { translatedErrorMessage } from "@/lib/api-client"

export type TaskChoice = {
  question: string
  hint?: string
  enter: string
  decline: string
  onDecline: () => Promise<void>
}

export function TaskChoiceForm({
  choice,
  answer,
  isPending,
  error,
  onAnswerChange,
  onSubmit,
}: {
  choice: TaskChoice
  answer: string
  isPending: boolean
  error: Error | null
  onAnswerChange: (answer: string) => void
  onSubmit: () => void
}) {
  const { t } = useTranslation(["participant", "common"])
  const id = useId()

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!isPending) onSubmit()
      }}
    >
      <RadioGroup
        aria-labelledby={`${id}-question`}
        aria-describedby={choice.hint ? `${id}-hint` : undefined}
        className="gap-1"
        value={answer}
        disabled={isPending}
        onValueChange={onAnswerChange}
      >
        <p
          id={`${id}-question`}
          className="text-sm font-medium"
        >
          {choice.question}
        </p>
        {choice.hint ? (
          <p
            id={`${id}-hint`}
            className="text-sm text-muted-foreground"
          >
            {choice.hint}
          </p>
        ) : null}
        {(
          [
            ["enter", choice.enter],
            ["decline", choice.decline],
          ] as const
        ).map(([value, label]) => (
          <div
            key={value}
            className="flex min-h-control items-center gap-3"
          >
            <RadioGroupItem
              id={`${id}-${value}`}
              value={value}
              className="size-5"
            />
            <Label
              htmlFor={`${id}-${value}`}
              className="flex min-h-control flex-1 items-center text-base font-normal"
            >
              {label}
            </Label>
          </div>
        ))}
      </RadioGroup>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>
            {translatedErrorMessage(error) ?? t("detail.steps.wishesSaveFailed")}
          </AlertDescription>
        </Alert>
      ) : null}
      <DialogFooter className="sm:gap-3 sm:*:flex-none">
        <DialogClose asChild>
          <Button
            type="button"
            size="lg"
            variant="outline"
            disabled={isPending}
          >
            {t("common:dialogStep.cancel")}
          </Button>
        </DialogClose>
        <PendingButton
          size="lg"
          type="submit"
          isPending={isPending}
        >
          {t(answer === "enter" ? "common:dialogStep.next" : "detail.tasks.saveAnswer")}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}
