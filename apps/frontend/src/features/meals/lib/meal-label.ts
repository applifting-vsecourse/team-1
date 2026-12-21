import { useTranslation } from "react-i18next"

import type { OrganizerMeals, ScheduledMeal } from "@/features/meals/api/meals"

export function useMealLabel() {
  const { t } = useTranslation("meals")
  return ({ id, name }: ScheduledMeal) => {
    if (name !== null) return name
    if (id === "breakfast" || id === "lunch" || id === "dinner") return t(`kitchen.${id}`)
    return ""
  }
}

export function formatMealRestrictions(meals: OrganizerMeals): string {
  return meals.options
    .filter((option) => meals.selectedOptionIds.includes(option.id))
    .map((option) => option.name)
    .join(", ")
}
