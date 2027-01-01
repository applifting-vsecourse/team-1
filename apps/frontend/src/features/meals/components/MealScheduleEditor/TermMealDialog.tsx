import { useState } from "react"
import { Pencil } from "lucide-react"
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
import { notify } from "@/lib/notify"
import { termLine } from "@/lib/term-label"

import {
  saveTermMealBounds,
  type MealSchedule,
  type MealScheduleTerm,
} from "@/features/meals/api/meals"
import { useScheduleMutation } from "@/features/meals/components/MealScheduleEditor/hooks/useScheduleMutation"
import { MealBoundSelect } from "@/features/meals/components/MealScheduleEditor/MealBoundSelect"
import { SaveFooter } from "@/features/meals/components/MealScheduleEditor/SaveFooter"

// Figma (Design system v2): #805 / Dialog jídla termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27814-6164 (mobile 27814-6208).
// Unlike the frames the first meal is a labelled field like the last one: the usual dialog layout.
export function TermMealDialog({
  eventId,
  term,
  schedule,
}: {
  eventId: string
  term: MealScheduleTerm
  schedule: MealSchedule
}) {
  const { t } = useTranslation("meals")
  const [isOpen, setIsOpen] = useState(false)
  const [firstMealId, setFirstMealId] = useState(term.firstMealId)
  const [lastMealId, setLastMealId] = useState(term.lastMealId)
  const mutation = useScheduleMutation(eventId, () => {
    setIsOpen(false)
    notify.success(t("schedule.saved"))
  })
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        if (mutation.isPending) return
        if (isNextOpen) {
          setFirstMealId(term.firstMealId)
          setLastMealId(term.lastMealId)
          mutation.reset()
        }
        setIsOpen(isNextOpen)
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          aria-label={t("schedule.editTerm", { name: termLine(term) })}
        >
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl">{t("schedule.termTitle")}</DialogTitle>
          <DialogDescription>{termLine(term)}</DialogDescription>
        </DialogHeader>
        <form
          className="grid grid-cols-[minmax(0,1fr)] gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!mutation.isPending) {
              mutation.mutate(() =>
                saveTermMealBounds(eventId, term.termId, { firstMealId, lastMealId }),
              )
            }
          }}
        >
          <MealBoundSelect
            id="term-first-meal"
            label={t("schedule.first")}
            day={term.startsOn}
            schedule={schedule}
            value={firstMealId}
            onChange={setFirstMealId}
            isDisabled={mutation.isPending}
          />
          <MealBoundSelect
            id="term-last-meal"
            label={t("schedule.last")}
            day={term.endsOn}
            schedule={schedule}
            value={lastMealId}
            onChange={setLastMealId}
            isDisabled={mutation.isPending}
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
