import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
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

// Figma: #1263 · Zdravotní omezení · dialog s volbou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-98926 (mobil: 28384-100228)
export function TaskChoiceDialog({
  title,
  description,
  actionLabel,
  variant,
  choice,
  isFormSaving = false,
  renderForm,
}: {
  title: string
  description: string
  actionLabel: string
  variant: "default" | "outline"
  choice?: TaskChoice
  isFormSaving?: boolean
  renderForm: (close: () => Promise<void>, back?: () => void) => ReactNode
}) {
  const { t } = useTranslation(["participant", "common"])
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [isEntering, setIsEntering] = useState(false)
  const [answer, setAnswer] = useState("enter")
  const shouldShowForm = !choice || isEntering
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if (isOpen) heading.current?.focus()
  }, [isOpen, shouldShowForm])
  const close = () => {
    setIsOpen(false)
    return Promise.resolve()
  }
  const mutation = useMutation({
    mutationFn: choice?.onDecline,
    onSuccess: close,
  })
  const isPending = mutation.isPending || isFormSaving

  const changeOpen = (shouldOpen: boolean) => {
    if (isPending) return
    if (shouldOpen) {
      setAnswer("enter")
      setIsEntering(false)
      mutation.reset()
    }
    setIsOpen(shouldOpen)
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={changeOpen}
    >
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant={variant}
          aria-label={actionLabel}
        >
          {t("detail.tasks.arrange")}
        </Button>
      </DialogTrigger>
      <DialogContent
        closeButtonDisabled={isPending}
        className="p-5 sm:max-w-130 sm:p-6 [&_[data-slot=dialog-title]]:text-xl"
        onInteractOutside={(event) => {
          if (shouldShowForm || isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle
            ref={heading}
            tabIndex={-1}
          >
            {title}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {description}
          </DialogDescription>
        </DialogHeader>
        {shouldShowForm ? (
          renderForm(close, choice ? () => setIsEntering(false) : undefined)
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (mutation.isPending) return
              if (answer === "enter") setIsEntering(true)
              else mutation.mutate()
            }}
          >
            <RadioGroup
              aria-labelledby={`${id}-question`}
              aria-describedby={choice.hint ? `${id}-hint` : undefined}
              className="gap-1"
              value={answer}
              disabled={mutation.isPending}
              onValueChange={(value) => {
                setAnswer(value)
                mutation.reset()
              }}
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
            {mutation.error ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {translatedErrorMessage(mutation.error) ?? t("detail.steps.wishesSaveFailed")}
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter className="sm:gap-3 sm:*:flex-none">
              <DialogClose asChild>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  disabled={mutation.isPending}
                >
                  {t("common:dialogStep.cancel")}
                </Button>
              </DialogClose>
              <PendingButton
                size="lg"
                type="submit"
                isPending={mutation.isPending}
              >
                {t(answer === "enter" ? "common:dialogStep.next" : "detail.tasks.saveAnswer")}
              </PendingButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
