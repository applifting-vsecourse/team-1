import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { LogoSymbol } from "@/components/atoms/Logo"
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

const mealColumns = ["breakfast", "lunch", "dinner"] as const

// Figma (Design system v2): #630 Přehled po dnech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-247641 (mobile 27789-247829, print 27789-249044).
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
  const participants = t("kitchen.participantCount", { count: term.total })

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
        <span className="flex items-center gap-1.5 font-semibold">
          <LogoSymbol className="size-5 text-logo-symbol" />
          togena
        </span>
      </header>
      <Card className="gap-0 p-0 print:block print:rounded-sm print:[&_[data-slot=table-container]]:overflow-visible">
        <div className="flex flex-col gap-1 px-4 pt-4 pb-2 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <h3 className="text-xl font-bold">{t("kitchen.dailyMeals")}</h3>
          <p className="text-sm text-muted-foreground">{participants}</p>
        </div>
        <Table
          aria-label={t("kitchen.dailyMeals")}
          role="table"
        >
          <TableHeader
            role="rowgroup"
            className="max-sm:sr-only print:not-sr-only print:table-header-group print:[&_tr]:border-border-strong"
          >
            <TableRow role="row">
              <TableHead
                role="columnheader"
                scope="col"
                className="px-4 print:px-2"
              >
                {t("kitchen.day")}
              </TableHead>
              {mealColumns.map((meal) => (
                <TableHead
                  key={meal}
                  role="columnheader"
                  scope="col"
                  className="w-32 px-4 text-right print:w-28 print:px-2"
                >
                  {t(`kitchen.${meal}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody
            role="rowgroup"
            className="max-sm:block print:table-row-group"
          >
            {term.dailyMeals.map((day) => (
              <TableRow
                key={day.date}
                role="row"
                className="max-sm:grid max-sm:grid-cols-3 max-sm:gap-1 max-sm:px-4 max-sm:py-2 print:table-row print:break-inside-avoid print:border-border-strong"
              >
                <th
                  scope="row"
                  role="rowheader"
                  aria-label={formatWeekdayDate(day.date)}
                  className="px-4 py-2 text-left font-normal max-sm:col-span-3 max-sm:p-0 print:h-11 print:px-2"
                >
                  <div className="flex items-center gap-3 print:hidden">
                    <DateTile date={day.date} />
                    <span className="sm:sr-only">{formatWeekdayDate(day.date)}</span>
                    <span
                      aria-hidden="true"
                      className="hidden sm:inline"
                    >
                      {formatWeekday(day.date)}
                    </span>
                  </div>
                  <span className="hidden print:inline">{formatWeekdayDate(day.date)}</span>
                </th>
                {mealColumns.map((meal) => (
                  <TableCell
                    key={meal}
                    role="cell"
                    className="px-4 tabular-nums max-sm:p-0 sm:text-right print:px-2 print:text-right"
                  >
                    <span
                      aria-hidden="true"
                      className="block text-xs text-muted-foreground sm:hidden print:hidden"
                    >
                      {t(`kitchen.${meal}`)}
                    </span>
                    {day[meal]}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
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
