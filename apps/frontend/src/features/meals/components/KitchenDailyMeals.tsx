import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { Logo } from "@/components/atoms/Logo"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatTime, formatWeekday, formatWeekdayDate } from "@/lib/date"
import { termDates } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { KitchenTerm } from "@/features/meals/api/meals"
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
  const participants = t("kitchen.participantCount", { count: term.total })
  const combinationName = useCombinationName(term.options)

  return (
    <div className={cn("space-y-6 print:space-y-4", className)}>
      <header className="hidden print:flex print:break-after-avoid print:items-start print:justify-between print:gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{t("kitchen.summaryView")}</h1>
          <p>{eventName}</p>
          <p className="text-sm">
            {t("kitchen.printDetails", { dates: termDates(term), participants })}
          </p>
        </div>
        <Logo isSmall />
      </header>
      <Card className="gap-0 p-0 print:hidden">
        <div className="flex flex-col gap-1 px-4 pt-4 pb-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-xl font-bold">{t("kitchen.dailyMeals")}</h3>
          <p className="text-sm text-muted-foreground">{participants}</p>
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
                className="px-4 sm:pl-[72px]"
              >
                {t("kitchen.day")}
              </TableHead>
              {term.meals.map((meal) => (
                <TableHead
                  key={meal.id}
                  role="columnheader"
                  scope="col"
                  className="w-32 px-4 text-right wrap-anywhere whitespace-normal"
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

function KitchenStayChanges({ stays }: { stays: KitchenTerm["stays"] }) {
  const { t } = useTranslation("meals")

  return (
    <Card className="gap-3 p-4 print:gap-2 print:border-0 print:p-0">
      <h3 className="text-xl font-bold">{t("kitchen.stayChanges")}</h3>
      {(["lateArrival", "earlyDeparture"] as const).map((field) => {
        const entries = stays.flatMap((person) => {
          const wallTime = person[field]
          return wallTime ? [{ ...person, wallTime }] : []
        })
        return (
          entries.length > 0 && (
            <div
              key={field}
              className="space-y-2 print:space-y-0"
            >
              <h4 className="text-sm font-normal text-muted-foreground print:hidden">
                {t(`kitchen.${field}`)}
              </h4>
              <ul className="space-y-1 text-sm">
                {entries.map(({ applicationId, firstName, lastName, wallTime }) => {
                  const name = `${firstName} ${lastName}`
                  const when = `${formatWeekdayDate(wallTime)} ${formatTime(wallTime)}`
                  return (
                    <li
                      key={applicationId}
                      className="print:break-inside-avoid"
                    >
                      <span className="print:hidden">
                        {t("kitchen.stayChange", { name, when })}
                      </span>
                      <span className="hidden print:inline">
                        {t(`kitchen.${field}Print`, { name, when })}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        )
      })}
    </Card>
  )
}

type Day = KitchenTerm["dailyMeals"][number]
type NameOf = (optionIds: string[]) => string

/** "Regular" for no restriction, otherwise the option names joined with " + " ("Vegetarian + gluten-free"). */
function useCombinationName(options: KitchenTerm["options"]): NameOf {
  const { t } = useTranslation("meals")
  const names = new Map(options.map((option) => [option.id, option.name]))
  return (optionIds) =>
    optionIds.length === 0
      ? t("kitchen.regularCombination")
      : optionIds
          .map((id, index) => {
            const name = names.get(id) ?? ""
            // Keep abbreviations ("BLP") intact: only a capitalised word loses its capital.
            const isWord = name.length > 1 && name.charAt(1) === name.charAt(1).toLocaleLowerCase()
            return index === 0 || !isWord
              ? name
              : name.charAt(0).toLocaleLowerCase() + name.slice(1)
          })
          .join(" + ")
}

/** The day and, once expanded, its combinations: a row each on desktop, grouped by meal on mobile. */
function DayRows({
  day,
  meals,
  nameOf,
}: {
  day: Day
  meals: KitchenTerm["meals"]
  nameOf: NameOf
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
        className="max-sm:grid max-sm:grid-cols-3 max-sm:gap-1 max-sm:px-4 max-sm:py-2"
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
            <DateTile date={day.date} />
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
            className="px-4 tabular-nums max-sm:p-0 max-sm:font-medium sm:text-right"
          >
            <span
              aria-hidden="true"
              className="block text-xs wrap-anywhere whitespace-normal text-muted-foreground sm:hidden"
            >
              {mealLabel(meal)}
            </span>
            {day.counts[meal.id]}
          </TableCell>
        ))}
      </TableRow>
      {isOpen &&
        day.combinations.map((combination) => {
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
                className="py-3 pr-4 pl-[72px] text-left font-normal wrap-anywhere whitespace-normal text-muted-foreground"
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
        })}
      {isOpen && hasCombinations && (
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
                    className="flex gap-3 border-b py-2 pr-4 pl-7 text-sm"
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
      )}
    </>
  )
}

/** A4: every day with all its combinations, whatever is expanded on screen. */
function PrintDailyMeals({ term, nameOf }: { term: KitchenTerm; nameOf: NameOf }) {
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
              className="px-2 py-1 text-right font-semibold wrap-anywhere"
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
