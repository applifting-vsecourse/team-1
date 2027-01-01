import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatTime, formatWeekdayDate } from "@/lib/date"

import type { KitchenTerm } from "@/features/meals/api/meals"
import { stayChangesOf } from "@/features/meals/components/KitchenDailyMeals/lib/stay-changes"

export function KitchenStayChanges({ stays }: { stays: KitchenTerm["stays"] }) {
  const { t } = useTranslation("meals")

  return (
    <Card className="gap-3 p-4 print:gap-2 print:border-0 print:p-0">
      <h3 className="text-xl font-bold">{t("kitchen.stayChanges")}</h3>
      {(["lateArrival", "earlyDeparture"] as const).map((field) => {
        const entries = stayChangesOf(stays, field)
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
