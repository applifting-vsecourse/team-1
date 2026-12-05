import { useTranslation } from "react-i18next"

import type { ScheduledMeal } from "@/features/meals/api/meals"

export function useMealLabel() {
  const { t } = useTranslation("meals")
  return ({ id, name }: ScheduledMeal) => {
    if (name !== null) return name
    if (id === "breakfast" || id === "lunch" || id === "dinner") return t(`kitchen.${id}`)
    return ""
  }
}
