import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { notify } from "@/lib/notify"

import { deleteScheduledMeal, type MealSchedule } from "@/features/meals/api/meals"
import { useScheduleMutation } from "@/features/meals/components/MealScheduleEditor/hooks/useScheduleMutation"
import { MealDialog } from "@/features/meals/components/MealScheduleEditor/MealDialog"
import { useMealLabel } from "@/features/meals/lib/meal-label"

export function ScheduledMealList({
  eventId,
  meals,
}: {
  eventId: string
  meals: MealSchedule["meals"]
}) {
  const { t } = useTranslation("meals")
  const mealLabel = useMealLabel()
  const remove = useScheduleMutation(eventId, () => notify.success(t("schedule.deleted")))
  const deleteMeal = (mealId: string) =>
    remove.mutate(() => deleteScheduledMeal(eventId, mealId), {
      onError: (error) => notify.error(error.message),
    })

  return (
    <Card className="gap-0 divide-y divide-border-strong border-border-strong p-0">
      <h2 className="px-4 py-4 text-xl font-bold">{t("schedule.meals")}</h2>
      {meals.length === 0 && (
        <p className="p-4 text-sm text-muted-foreground">{t("schedule.emptyMeals")}</p>
      )}
      {meals.map((meal) => (
        <div
          key={meal.id}
          className="flex items-center gap-1 px-4 py-2 text-sm sm:gap-4"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
            <span className="wrap-anywhere">{mealLabel(meal)}</span>
            <span className="text-muted-foreground">{meal.time.replace(/^0/, "")}</span>
          </div>
          <div className="flex shrink-0 gap-1">
            <MealDialog
              eventId={eventId}
              meal={meal}
              trigger={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("schedule.editMeal", { name: mealLabel(meal) })}
                >
                  <Pencil />
                </Button>
              }
            />
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={remove.isPending}
              aria-label={t("schedule.deleteMeal", { name: mealLabel(meal) })}
              onClick={() => deleteMeal(meal.id)}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      ))}
    </Card>
  )
}
