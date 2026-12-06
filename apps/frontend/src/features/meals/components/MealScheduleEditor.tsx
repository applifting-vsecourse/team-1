import { useState, type ReactElement } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formatWeekdayDate } from "@/lib/date"
import { parseTimeInput } from "@/lib/date-input"
import { notify } from "@/lib/notify"
import { termDates, termLine, termName } from "@/lib/term-label"

import {
  deleteScheduledMeal,
  kitchenSummaryQueryOptions,
  mealScheduleQueryOptions,
  saveScheduledMeal,
  saveTermMealBounds,
  type MealSchedule,
  type MealScheduleTerm,
  type ScheduledMeal,
} from "@/features/meals/api/meals"
import { useMealLabel } from "@/features/meals/lib/meal-label"

function useScheduleMutation(eventId: string, onSuccess?: () => void) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (save: () => Promise<void>) => save(),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries(mealScheduleQueryOptions(eventId)),
        client.invalidateQueries(kitchenSummaryQueryOptions(eventId)),
      ])
      onSuccess?.()
    },
  })
}

export function AddScheduledMeal({ eventId }: { eventId: string }) {
  const { t } = useTranslation("meals")
  return (
    <MealDialog
      eventId={eventId}
      trigger={
        <Button size="lg">
          <Plus />
          {t("schedule.add")}
        </Button>
      }
    />
  )
}

// Figma (Design system v2): #805 / Jídla a termíny akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27814-5510 (mobile 27814-5721).
export function MealScheduleEditor({ eventId }: { eventId: string }) {
  const { t } = useTranslation("meals")
  const label = useMealLabel()
  const query = useQuery(mealScheduleQueryOptions(eventId))
  const remove = useScheduleMutation(eventId, () => notify.success(t("schedule.deleted")))
  if (query.isPending) return <LoadingState />
  if (query.error) {
    return (
      <ErrorState
        title={t("schedule.view")}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const schedule = query.data
  return (
    <div className="space-y-6 print:hidden">
      <Card className="gap-0 divide-y divide-border-strong border-border-strong p-0">
        <h2 className="px-4 py-4 text-xl font-bold">{t("schedule.meals")}</h2>
        {schedule.meals.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">{t("schedule.emptyMeals")}</p>
        )}
        {schedule.meals.map((meal) => (
          <div
            key={meal.id}
            className="flex items-center gap-1 px-4 py-2 text-sm sm:gap-4"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
              <span className="wrap-anywhere">{label(meal)}</span>
              <span className="text-muted-foreground">{meal.time.replace(/^0/, "")}</span>
            </div>
            <div className="flex shrink-0 gap-1">
              <MealDialog
                eventId={eventId}
                meal={meal}
                trigger={
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label={t("schedule.editMeal", { name: label(meal) })}
                  >
                    <Pencil />
                  </Button>
                }
              />
              <Button
                variant="ghost"
                size="icon-lg"
                disabled={remove.isPending}
                aria-label={t("schedule.deleteMeal", { name: label(meal) })}
                onClick={() =>
                  remove.mutate(() => deleteScheduledMeal(eventId, meal.id), {
                    onError: (error) => notify.error(error.message),
                  })
                }
              >
                <Trash2 />
              </Button>
            </div>
          </div>
        ))}
      </Card>
      <Card className="gap-0 divide-y divide-border-strong border-border-strong p-0">
        <h2 className="px-4 py-4 text-xl font-bold">{t("schedule.termBounds")}</h2>
        {schedule.terms.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">{t("schedule.emptyTerms")}</p>
        )}
        {schedule.terms.map((term) => {
          const first = schedule.meals.find(
            ({ id }) => id === (term.firstMealId ?? schedule.defaultMealId),
          )
          const last = schedule.meals.find(
            ({ id }) => id === (term.lastMealId ?? schedule.defaultMealId),
          )
          return (
            <div
              key={term.termId}
              className="flex items-center gap-4 px-4 py-2 text-sm"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1 lg:flex-row lg:items-center lg:gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <DateTile date={term.startsOn} />
                  <div className="wrap-anywhere">
                    {termName(term) && <p className="font-semibold">{termName(term)}</p>}
                    <p className="text-muted-foreground">{termDates(term)}</p>
                  </div>
                </div>
                {first && (
                  <p className="text-muted-foreground">
                    {t("schedule.firstValue", {
                      value: `${formatWeekdayDate(term.startsOn)} · ${label(first)}`,
                    })}
                  </p>
                )}
                {last && (
                  <p className="text-muted-foreground">
                    {t("schedule.lastValue", {
                      value: `${formatWeekdayDate(term.endsOn)} · ${label(last)}`,
                    })}
                  </p>
                )}
              </div>
              {schedule.meals.length > 0 && (
                <TermMealDialog
                  eventId={eventId}
                  term={term}
                  schedule={schedule}
                />
              )}
            </div>
          )
        })}
      </Card>
    </div>
  )
}

function SaveFooter({ isPending, error }: { isPending: boolean; error: Error | null }) {
  const { t } = useTranslation("meals")
  return (
    <>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      <DialogFooter className="sm:gap-2 sm:*:flex-none">
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isPending}
          >
            {t("edit.cancel")}
          </Button>
        </DialogClose>
        <PendingButton
          type="submit"
          size="lg"
          isPending={isPending}
        >
          {t("schedule.save")}
        </PendingButton>
      </DialogFooter>
    </>
  )
}

// Figma (Design system v2): #805 / Dialog jídla · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27814-6073 (mobile 27814-6117).
function MealDialog({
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
        className="max-sm:top-[calc(var(--dialog-viewport-top,0px)+var(--dialog-viewport-height,100dvh))] max-sm:max-w-full max-sm:-translate-y-full max-sm:rounded-b-none max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-sm:shadow-none"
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
          <div className="grid gap-2">
            <Label htmlFor="meal-name">{t("schedule.name")}</Label>
            <Input
              id="meal-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              required
              disabled={mutation.isPending}
              aria-invalid={isSubmitted && !name.trim()}
              aria-describedby={isSubmitted && !name.trim() ? "meal-name-error" : undefined}
            />
            {isSubmitted && !name.trim() && (
              <p
                id="meal-name-error"
                className="text-sm text-destructive"
              >
                {t("schedule.nameError")}
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="meal-time">{t("schedule.time")}</Label>
            <Input
              id="meal-time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              required
              disabled={mutation.isPending}
              aria-invalid={isSubmitted && !parsedTime}
              aria-describedby={isSubmitted && !parsedTime ? "meal-time-error" : undefined}
            />
            {isSubmitted && !parsedTime && (
              <p
                id="meal-time-error"
                className="text-sm text-destructive"
              >
                {t("schedule.timeError")}
              </p>
            )}
          </div>
          <SaveFooter
            isPending={mutation.isPending}
            error={mutation.error}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Figma (Design system v2): #805 / Dialog jídla termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27814-6164 (mobile 27814-6208).
function TermMealDialog({
  eventId,
  term,
  schedule,
}: {
  eventId: string
  term: MealScheduleTerm
  schedule: MealSchedule
}) {
  const { t } = useTranslation("meals")
  const label = useMealLabel()
  const [isOpen, setIsOpen] = useState(false)
  const [firstMealId, setFirstMealId] = useState(term.firstMealId)
  const [lastMealId, setLastMealId] = useState(term.lastMealId)
  const mutation = useScheduleMutation(eventId, () => {
    setIsOpen(false)
    notify.success(t("schedule.saved"))
  })
  const inherited = "default"
  const defaultMeal = schedule.meals.find(({ id }) => id === schedule.defaultMealId)
  const items = (day: string) => (
    <>
      {defaultMeal && (
        <SelectItem value={inherited}>
          {t("schedule.defaultMeal", {
            value: `${formatWeekdayDate(day)} · ${label(defaultMeal)}`,
          })}
        </SelectItem>
      )}
      {schedule.meals.map((meal) => (
        <SelectItem
          key={meal.id}
          value={meal.id}
        >
          {formatWeekdayDate(day)} · {label(meal)}
        </SelectItem>
      ))}
    </>
  )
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
          size="icon-lg"
          className="shrink-0"
          aria-label={t("schedule.editTerm", { name: termLine(term) })}
        >
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-sm:max-w-full">
        <DialogHeader>
          <DialogTitle className="text-xl">{t("schedule.termTitle")}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!mutation.isPending) {
              mutation.mutate(() =>
                saveTermMealBounds(eventId, term.termId, { firstMealId, lastMealId }),
              )
            }
          }}
        >
          <DialogDescription className="order-2 text-sm text-muted-foreground sm:order-1 sm:text-center">
            {termLine(term)}
          </DialogDescription>
          <div className="order-1 sm:order-2 sm:self-center">
            <Select
              value={firstMealId ?? inherited}
              onValueChange={(id) => setFirstMealId(id === inherited ? null : id)}
              disabled={mutation.isPending}
            >
              <ToolbarSelectTrigger
                label={t("kitchen.termLabel")}
                aria-labelledby={undefined}
                aria-label={t("schedule.first")}
                className="sm:w-auto"
              />
              <SelectContent>{items(term.startsOn)}</SelectContent>
            </Select>
          </div>
          <div className="order-3 grid gap-2">
            <Label htmlFor="term-last-meal">{t("schedule.last")}</Label>
            <Select
              value={lastMealId ?? inherited}
              onValueChange={(id) => setLastMealId(id === inherited ? null : id)}
              disabled={mutation.isPending}
            >
              <SelectTrigger id="term-last-meal">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>{items(term.endsOn)}</SelectContent>
            </Select>
          </div>
          <div className="order-4 space-y-4">
            <SaveFooter
              isPending={mutation.isPending}
              error={mutation.error}
            />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
