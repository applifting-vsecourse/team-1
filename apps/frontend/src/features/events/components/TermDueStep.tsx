import { useState } from "react"
import { useTranslation } from "react-i18next"

import { DateCalendar } from "@/components/atoms/DateCalendar"
import { formatDate, formatDateRange } from "@/lib/date"
import { isoToLocalDate, localDateToIso, todayIsoInAppZone } from "@/lib/date-input"

import { latestPaymentDate } from "@/features/events/lib/payment-date"

// Figma: Splatnost · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-56609 (mobile 28422-57037), vybráno 28422-57365 (mobile 28422-57788)
export function TermDueStep({
  startsOn,
  endsOn,
  previous,
  selected,
  onChange,
  isPending,
}: {
  startsOn: string
  endsOn: string
  previous?: string | null
  selected: string
  onChange: (value: string) => void
  isPending: boolean
}) {
  const { t } = useTranslation("events")
  const today = isoToLocalDate(todayIsoInAppZone())
  const latest = latestPaymentDate(startsOn)
  const max = latest ? isoToLocalDate(latest) : undefined
  const from = isoToLocalDate(startsOn)
  const to = isoToLocalDate(endsOn)
  const [month, setMonth] = useState(max ?? new Date())
  if (!max || !from || !to || !today) return null
  return (
    <>
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">{t("terms.form.chooseDue")}</h3>
        <p className="text-sm text-muted-foreground">
          {previous
            ? t("terms.form.replacementReason", {
                start: formatDate(startsOn),
                date: formatDate(previous),
              })
            : t("terms.form.missingDue", { start: formatDate(startsOn) })}
        </p>
      </div>
      <DateCalendar
        mode="single"
        required
        isCompact
        isDisabled={isPending}
        selected={isoToLocalDate(selected)}
        onSelect={(day) => onChange(localDateToIso(day))}
        className="w-full"
        month={month}
        onMonthChange={setMonth}
        startMonth={today}
        endMonth={to}
        min={today}
        max={max}
        modifiers={{ term: { from, to } }}
        modifiersClassNames={{ term: "rounded-md bg-disabled" }}
      />
      <div className="flex flex-col gap-2 text-sm">
        <p className="flex items-center gap-2">
          <span className="h-3 w-5 rounded bg-disabled" />
          {t("terms.form.periodLegend", {
            range: formatDateRange(startsOn, endsOn, { shouldShowYear: true }),
          })}
        </p>
        <p>{t("terms.form.lastPayment", { date: formatDate(max) })}</p>
        <p className="text-muted-foreground">{t("terms.form.confirmedDue")}</p>
      </div>
    </>
  )
}
