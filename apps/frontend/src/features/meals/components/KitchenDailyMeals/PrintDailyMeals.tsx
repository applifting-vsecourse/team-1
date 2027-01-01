import { useTranslation } from "react-i18next"

import { formatWeekdayDate } from "@/lib/date"

import type { KitchenTerm } from "@/features/meals/api/meals"
import type { NameOfCombination } from "@/features/meals/components/KitchenDailyMeals/types"
import { useMealLabel } from "@/features/meals/lib/meal-label"

/** A4: every day with all its combinations, whatever is expanded on screen. */
export function PrintDailyMeals({
  term,
  nameOf,
}: {
  term: KitchenTerm
  nameOf: NameOfCombination
}) {
  const { t } = useTranslation("meals")
  const mealLabel = useMealLabel()

  return (
    <table
      aria-hidden="true"
      data-testid="print-daily-meals"
      className="hidden w-full rounded-sm border border-border-strong text-sm print:table"
    >
      <thead>
        <tr className="border-b-2 border-border-strong text-left">
          <th className="px-2 py-1 font-semibold">{t("kitchen.day")}</th>
          {term.meals.map((meal) => (
            <th
              key={meal.id}
              className="px-2 py-1 text-right font-semibold"
            >
              {mealLabel(meal)}
            </th>
          ))}
        </tr>
      </thead>
      {term.dailyMeals.map((day) => (
        <tbody
          key={day.date}
          className="break-inside-avoid"
        >
          <tr className="border-b border-border-strong text-xs font-semibold">
            <th className="px-2 py-1 text-left">{formatWeekdayDate(day.date)}</th>
            {term.meals.map((meal) => (
              <td
                key={meal.id}
                className="px-2 py-1 text-right tabular-nums"
              >
                {day.counts[meal.id]}
              </td>
            ))}
          </tr>
          {day.combinations.map((combination) => (
            <tr
              key={combination.optionIds.join()}
              className="border-b border-border-strong/50 text-xs"
            >
              <td className="py-0.5 pr-2 pl-6">{nameOf(combination.optionIds)}</td>
              {term.meals.map((meal) => (
                <td
                  key={meal.id}
                  className="px-2 py-0.5 text-right tabular-nums"
                >
                  {combination.counts[meal.id]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  )
}
