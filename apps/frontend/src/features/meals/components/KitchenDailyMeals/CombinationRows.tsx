import { TableCell, TableRow } from "@/components/ui/table"

import type { KitchenTerm } from "@/features/meals/api/meals"
import type {
  KitchenDay,
  NameOfCombination,
} from "@/features/meals/components/KitchenDailyMeals/types"

/** The combinations of an expanded day on desktop: a table row each. */
export function CombinationRows({
  day,
  meals,
  nameOf,
}: {
  day: KitchenDay
  meals: KitchenTerm["meals"]
  nameOf: NameOfCombination
}) {
  return day.combinations.map((combination) => {
    const name = nameOf(combination.optionIds)
    return (
      <TableRow
        key={combination.optionIds.join()}
        role="row"
        className="bg-wash text-sm hover:bg-wash max-sm:hidden"
      >
        <th
          scope="row"
          role="rowheader"
          className="py-3 pr-4 pl-18 text-left font-normal wrap-anywhere whitespace-normal text-muted-foreground"
        >
          {name}
        </th>
        {meals.map((meal) => (
          <TableCell
            key={meal.id}
            role="cell"
            className="px-4 text-right tabular-nums"
          >
            {combination.counts[meal.id]}
          </TableCell>
        ))}
      </TableRow>
    )
  })
}
