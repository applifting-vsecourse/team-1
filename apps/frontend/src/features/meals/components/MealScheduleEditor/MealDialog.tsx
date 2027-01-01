import { useState, type ReactElement } from "react"
import { useTranslation } from "react-i18next"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { parseTimeInput } from "@/lib/date-input"
import { notify } from "@/lib/notify"

import { saveScheduledMeal, type ScheduledMeal } from "@/features/meals/api/meals"
import { useScheduleMutation } from "@/features/meals/components/MealScheduleEditor/hooks/useScheduleMutation"
import { MealTextField } from "@/features/meals/components/MealScheduleEditor/MealTextField"
import { SaveFooter } from "@/features/meals/components/MealScheduleEditor/SaveFooter"
import { useMealLabel } from "@/features/meals/lib/meal-label"

// Figma (Design system v2): #805 / Dialog jídla · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27814-6073 (mobile 27814-6117).
export function MealDialog({
  eventId,
  meal,
  trigger,
}: {
  eventId: string
  meal?: ScheduledMeal
  trigger: ReactElement
}) {
  const { t } = useTranslation("meals")
  const label = useMealLabel()
  const originalName = meal ? label(meal) : ""
  const [isOpen, setIsOpen] = useState(false)
  const [name, setName] = useState("")
  const [time, setTime] = useState("")
  const [isSubmitted, setSubmitted] = useState(false)
  const mutation = useScheduleMutation(eventId, () => {
    setIsOpen(false)
    notify.success(t("schedule.saved"))
  })
  const parsedTime = parseTimeInput(time)
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        if (mutation.isPending) return
        if (isNextOpen) {
          setName(originalName)
          setTime(meal?.time ?? "")
          setSubmitted(false)
          mutation.reset()
        }
        setIsOpen(isNextOpen)
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          if (
            window.matchMedia?.("(width < 40rem)").matches &&
            event.target instanceof HTMLElement
          ) {
            // Let the organizer choose a field before opening the phone keyboard.
            event.preventDefault()
            event.target.focus({ preventScroll: true })
          }
        }}
        closeButtonDisabled={mutation.isPending}
      >
        <DialogHeader>
          <DialogTitle className="text-xl">
            {t(meal ? "schedule.edit" : "schedule.add")}
          </DialogTitle>
        </DialogHeader>
        <form
          className="grid grid-cols-[minmax(0,1fr)] gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setSubmitted(true)
            const trimmed = name.trim()
            if (!trimmed || !parsedTime || mutation.isPending) return
            mutation.mutate(() =>
              saveScheduledMeal(eventId, meal?.id, {
                name: meal?.name === null && trimmed === originalName ? null : trimmed,
                time: parsedTime,
              }),
            )
          }}
        >
          <MealTextField
            id="meal-name"
            label={t("schedule.name")}
            value={name}
            onChange={setName}
            maxLength={100}
            isDisabled={mutation.isPending}
            error={isSubmitted && !name.trim() ? t("schedule.nameError") : undefined}
          />
          <MealTextField
            id="meal-time"
            label={t("schedule.time")}
            value={time}
            onChange={setTime}
            isDisabled={mutation.isPending}
            error={isSubmitted && !parsedTime ? t("schedule.timeError") : undefined}
          />
          <SaveFooter
            isPending={mutation.isPending}
            error={mutation.error}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}
