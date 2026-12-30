import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

import { TaskChoiceForm, type TaskChoice } from "@/features/participant/components/TaskChoiceForm"

// Figma: Zdravotní omezení · dialog s volbou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-98926 (mobil: 28384-100228)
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
  const { t } = useTranslation("participant")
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
          <TaskChoiceForm
            choice={choice}
            answer={answer}
            isPending={mutation.isPending}
            error={mutation.error}
            onAnswerChange={(value) => {
              setAnswer(value)
              mutation.reset()
            }}
            onSubmit={() => {
              if (answer === "enter") setIsEntering(true)
              else mutation.mutate()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
