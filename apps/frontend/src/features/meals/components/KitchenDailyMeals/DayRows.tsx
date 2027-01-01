import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { formatWeekday, formatWeekdayDate } from "@/lib/date"
import { cn } from "@/lib/utils"

import type { KitchenTerm } from "@/features/meals/api/meals"
import { CombinationList } from "@/features/meals/components/KitchenDailyMeals/CombinationList"
import { CombinationRows } from "@/features/meals/components/KitchenDailyMeals/CombinationRows"
import type {
  KitchenDay,
  NameOfCombination,
} from "@/features/meals/components/KitchenDailyMeals/types"
import { useMealLabel } from "@/features/meals/lib/meal-label"

/** The day and, once expanded, its combinations: a row each on desktop, grouped by meal on mobile. */
export function DayRows({
  day,
  meals,
  nameOf,
}: {
  day: KitchenDay
  meals: KitchenTerm["meals"]
  nameOf: NameOfCombination
}) {
  const { t } = useTranslation("meals")
  const mealLabel = useMealLabel()
  const [isOpen, setIsOpen] = useState(false)
  const hasCombinations = day.combinations.length > 0
  const label = formatWeekdayDate(day.date)

  return (
    <>
      <TableRow
        role="row"
        className="max-sm:grid max-sm:grid-cols-3 max-sm:gap-2 max-sm:px-4 max-sm:py-2"
      >
        <th
          scope="row"
          role="rowheader"
          aria-label={label}
          className="px-4 py-2 text-left font-normal max-sm:col-span-3 max-sm:p-0"
        >
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              disabled={!hasCombinations}
              aria-expanded={isOpen}
              aria-label={t(isOpen ? "kitchen.collapseDay" : "kitchen.expandDay", { day: label })}
              onClick={() => setIsOpen(!isOpen)}
              className="max-sm:order-last sm:order-first"
            >
              <ChevronDown className={cn("transition-transform", isOpen && "rotate-180")} />
            </Button>
            <DateTile
              date={day.date}
              className="max-sm:w-10 max-sm:pb-0.5 max-sm:[&>:last-child]:text-base/5"
            />
            <span className="max-sm:flex-1 sm:sr-only">{label}</span>
            <span
              aria-hidden="true"
              className={cn("hidden sm:inline", isOpen ? "font-semibold" : "font-medium")}
            >
              {formatWeekday(day.date)}
            </span>
          </div>
        </th>
        {meals.map((meal) => (
          <TableCell
            key={meal.id}
            role="cell"
            className="px-4 tabular-nums max-sm:p-0 max-sm:text-xl max-sm:font-bold sm:text-right"
          >
            <span
              aria-hidden="true"
              className="block text-xs font-normal wrap-break-word whitespace-normal text-muted-foreground sm:hidden"
            >
              {mealLabel(meal)}
            </span>
            {day.counts[meal.id]}
          </TableCell>
        ))}
      </TableRow>
      {isOpen && (
        <CombinationRows
          day={day}
          meals={meals}
          nameOf={nameOf}
        />
      )}
      {isOpen && hasCombinations && (
        <CombinationList
          day={day}
          meals={meals}
          nameOf={nameOf}
        />
      )}
    </>
  )
}
