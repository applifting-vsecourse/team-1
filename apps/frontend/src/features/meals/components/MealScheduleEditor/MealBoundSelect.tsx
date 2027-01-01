import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formatWeekdayDate } from "@/lib/date"

import type { MealSchedule } from "@/features/meals/api/meals"
import { useMealLabel } from "@/features/meals/lib/meal-label"

/** The value of the option that follows the event's default meal. */
const INHERITED = "default"

type MealBoundSelectProps = {
  id: string
  label: string
  /** The day of the term the meal is eaten on. */
  day: string
  schedule: MealSchedule
  /** `null` follows the default meal. */
  value: string | null
  onChange: (mealId: string | null) => void
  isDisabled: boolean
}

export function MealBoundSelect({
  id,
  label,
  day,
  schedule,
  value,
  onChange,
  isDisabled,
}: MealBoundSelectProps) {
  const { t } = useTranslation("meals")
  const mealLabel = useMealLabel()
  const defaultMeal = schedule.meals.find((meal) => meal.id === schedule.defaultMealId)

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value ?? INHERITED}
        onValueChange={(next) => onChange(next === INHERITED ? null : next)}
        disabled={isDisabled}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {defaultMeal && (
            <SelectItem value={INHERITED}>
              {t("schedule.defaultMeal", {
                value: `${formatWeekdayDate(day)} · ${mealLabel(defaultMeal)}`,
              })}
            </SelectItem>
          )}
          {schedule.meals.map((meal) => (
            <SelectItem
              key={meal.id}
              value={meal.id}
            >
              {formatWeekdayDate(day)} · {mealLabel(meal)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
