import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { formatWeekdayDate } from "@/lib/date"
import { termDates, termName } from "@/lib/term-label"

import type { MealSchedule, MealScheduleTerm } from "@/features/meals/api/meals"
import { TermMealDialog } from "@/features/meals/components/MealScheduleEditor/TermMealDialog"
import { useMealLabel } from "@/features/meals/lib/meal-label"

export function TermBoundsRow({
  eventId,
  term,
  schedule,
}: {
  eventId: string
  term: MealScheduleTerm
  schedule: MealSchedule
}) {
  const { t } = useTranslation("meals")
  const mealLabel = useMealLabel()
  const first = schedule.meals.find(({ id }) => id === (term.firstMealId ?? schedule.defaultMealId))
  const last = schedule.meals.find(({ id }) => id === (term.lastMealId ?? schedule.defaultMealId))

  return (
    <div className="flex items-center gap-4 px-4 py-2 text-sm">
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
              value: `${formatWeekdayDate(term.startsOn)} · ${mealLabel(first)}`,
            })}
          </p>
        )}
        {last && (
          <p className="text-muted-foreground">
            {t("schedule.lastValue", {
              value: `${formatWeekdayDate(term.endsOn)} · ${mealLabel(last)}`,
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
}
