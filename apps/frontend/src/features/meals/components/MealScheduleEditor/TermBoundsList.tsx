import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import type { MealSchedule } from "@/features/meals/api/meals"
import { TermBoundsRow } from "@/features/meals/components/MealScheduleEditor/TermBoundsRow"

/** The first and the last meal of every term. */
export function TermBoundsList({ eventId, schedule }: { eventId: string; schedule: MealSchedule }) {
  const { t } = useTranslation("meals")

  return (
    <Card className="gap-0 divide-y divide-border-strong border-border-strong p-0">
      <h2 className="px-4 py-4 text-xl font-bold">{t("schedule.termBounds")}</h2>
      {schedule.terms.length === 0 && (
        <p className="p-4 text-sm text-muted-foreground">{t("schedule.emptyTerms")}</p>
      )}
      {schedule.terms.map((term) => (
        <TermBoundsRow
          key={term.termId}
          eventId={eventId}
          term={term}
          schedule={schedule}
        />
      ))}
    </Card>
  )
}
