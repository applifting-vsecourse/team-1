import { useTranslation } from "react-i18next"

import { formatDate, formatDateRange } from "@/lib/date"

import { latestPaymentDate } from "@/features/events/lib/payment-date"

// Figma: Kalendář s povolenými dny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28461-66171 (mobile 28461-66513)
// Figma: Akce bez termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28461-67193 (mobile 28461-67548)
/** The texts under the calendar of a launch date; without a term there is no upper bound. */
export function LaunchCalendarNote({
  term,
  isNewTerm = false,
}: {
  term?: { startsOn: string; endsOn: string }
  isNewTerm?: boolean
}) {
  const { t } = useTranslation("events")
  const latest = term && latestPaymentDate(term.startsOn)
  if (!term || !latest) {
    return (
      <p className="max-w-64 text-sm text-muted-foreground">{t("registration.calendar.noTerm")}</p>
    )
  }
  const range = formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="flex items-center gap-2">
        <span className="h-3 w-5 rounded bg-disabled" />
        {t(isNewTerm ? "registration.calendar.newTerm" : "registration.calendar.nearestTerm", {
          range,
        })}
      </p>
      <p className="max-w-64 text-muted-foreground">
        {t("registration.calendar.latest", { date: formatDate(latest) })}
      </p>
    </div>
  )
}
