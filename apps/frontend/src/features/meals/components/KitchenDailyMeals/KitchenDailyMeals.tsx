import { useTranslation } from "react-i18next"

import { Logo } from "@/components/atoms/Logo"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { termDatesLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { KitchenTerm } from "@/features/meals/api/meals"
import { DayRows } from "@/features/meals/components/KitchenDailyMeals/DayRows"
import { KitchenStayChanges } from "@/features/meals/components/KitchenDailyMeals/KitchenStayChanges"
import { PrintDailyMeals } from "@/features/meals/components/KitchenDailyMeals/PrintDailyMeals"
import { getKitchenCombinationName } from "@/features/meals/lib/kitchen-combination-name"
import { useMealLabel } from "@/features/meals/lib/meal-label"

// Figma (Design system v2): #630 Přehled po dnech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-247641 (mobile 27789-247829, print 27789-249044).
// Figma (Design system v2): #804 Rozbalený den s kombinacemi · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-250570 (mobile 27789-250779, print A4 27789-249098).
export function KitchenDailyMeals({
  term,
  eventName,
  className,
}: {
  term: KitchenTerm
  eventName: string
  className?: string
}) {
  const { t } = useTranslation("meals")
  const mealLabel = useMealLabel()
  const diners = t("kitchen.dinerCount", { count: term.total })
  const combinationName = getKitchenCombinationName(term.options, t("kitchen.regularCombination"))

  return (
    <div className={cn("space-y-6 print:space-y-4", className)}>
      <header className="hidden print:flex print:break-after-avoid print:items-start print:justify-between print:gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{t("kitchen.summaryView")}</h1>
          <p>{eventName}</p>
          <p className="text-sm">
            {t("kitchen.printDetails", { dates: termDatesLine(term), diners })}
          </p>
        </div>
        <Logo isSmall />
      </header>
      {/* Clipped, so that the hover of the last row follows the corners of the card. */}
      <Card className="gap-0 overflow-hidden p-0 print:hidden">
        <div className="flex flex-col gap-1 px-4 pt-4 pb-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-xl font-bold">{t("kitchen.dailyMeals")}</h3>
          <p className="text-sm text-muted-foreground">{diners}</p>
        </div>
        <Table
          aria-label={t("kitchen.dailyMeals")}
          role="table"
        >
          <TableHeader
            role="rowgroup"
            className="max-sm:sr-only"
          >
            <TableRow role="row">
              <TableHead
                role="columnheader"
                scope="col"
                className="px-4 sm:pl-18"
              >
                {t("kitchen.day")}
              </TableHead>
              {term.meals.map((meal) => (
                <TableHead
                  key={meal.id}
                  role="columnheader"
                  scope="col"
                  className="w-32 px-4 text-right whitespace-normal"
                >
                  {mealLabel(meal)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody
            role="rowgroup"
            className="max-sm:block"
          >
            {term.dailyMeals.map((day) => (
              <DayRows
                key={day.date}
                day={day}
                meals={term.meals}
                nameOf={combinationName}
              />
            ))}
          </TableBody>
        </Table>
      </Card>
      <PrintDailyMeals
        term={term}
        nameOf={combinationName}
      />
      {term.stays.length > 0 && <KitchenStayChanges stays={term.stays} />}
    </div>
  )
}
