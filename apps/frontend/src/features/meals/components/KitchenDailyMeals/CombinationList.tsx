import { TableCell, TableRow } from "@/components/ui/table"

import type { KitchenTerm } from "@/features/meals/api/meals"
import type {
  KitchenDay,
  NameOfCombination,
} from "@/features/meals/components/KitchenDailyMeals/types"
import { useMealLabel } from "@/features/meals/lib/meal-label"

/** The combinations of an expanded day on mobile: one cell, grouped by meal. */
export function CombinationList({
  day,
  meals,
  nameOf,
}: {
  day: KitchenDay
  meals: KitchenTerm["meals"]
  nameOf: NameOfCombination
}) {
  const mealLabel = useMealLabel()

  return (
    <TableRow
      role="row"
      className="block bg-wash hover:bg-wash sm:hidden"
    >
      <TableCell className="block p-0 whitespace-normal">
        {meals.map((meal) => (
          <dl key={meal.id}>
            <div className="flex gap-3 border-b px-4 py-2.5 text-sm font-semibold">
              <dt className="flex-1">{mealLabel(meal)}</dt>
              <dd className="tabular-nums">{day.counts[meal.id]}</dd>
            </div>
            {day.combinations.map((combination) => (
              <div
                key={combination.optionIds.join()}
                className="flex gap-3 border-b py-2 pr-4 pl-8 text-sm"
              >
                <dt className="flex-1 wrap-anywhere text-muted-foreground">
                  {nameOf(combination.optionIds)}
                </dt>
                <dd className="tabular-nums">{combination.counts[meal.id]}</dd>
              </div>
            ))}
          </dl>
        ))}
      </TableCell>
    </TableRow>
  )
}
