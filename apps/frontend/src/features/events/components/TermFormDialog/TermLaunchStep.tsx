import { useId, useState } from "react"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateCalendar } from "@/components/atoms/DateCalendar"
import { TimeSelect } from "@/components/molecules/TimeSelect"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { formatDate } from "@/lib/date"
import { isoToLocalDate, localDateToIso } from "@/lib/date-input"

import { LaunchCalendarNote } from "@/features/events/components/LaunchCalendarNote"
import type { LaunchReschedule } from "@/features/events/hooks/useLaunchReschedule"
import { usePragueToday } from "@/features/events/hooks/usePragueToday"
import { latestPaymentDate } from "@/features/events/lib/payment-date"
import { registrationDateTime } from "@/features/events/lib/registration-launch"

// Figma: Přidat termín · krok 2 ze 2, Spuštění · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28462-67702 (mobile 28462-68283), vybráno 28462-68784 (mobile 28462-69375)
export function TermLaunchStep({
  launch,
  isPending,
}: {
  launch: LaunchReschedule
  isPending: boolean
}) {
  const { t } = useTranslation("events")
  const { t: errorText } = useTranslation("errors")
  const id = useId()
  const { limitingTerm: term, scheduled, newStart } = launch
  const today = isoToLocalDate(usePragueToday())
  const latest = term && latestPaymentDate(term.startsOn)
  const max = latest ? isoToLocalDate(latest) : undefined
  const from = term && isoToLocalDate(term.startsOn)
  const to = term && isoToLocalDate(term.endsOn)
  const message = launch.hasDayPassed
    ? t("terms.form.launchDayPassed")
    : launch.error && errorText(launch.error)
  const [month, setMonth] = useState(max ?? new Date())
  if (!term || !scheduled || !newStart || !today || !max || !from) return null
  return (
    <>
      <Alert variant="warning">
        <TriangleAlert />
        <AlertTitle>{t("terms.form.launchWarningTitle")}</AlertTitle>
        <AlertDescription>
          {t(launch.isMove ? "terms.form.launchWarningMoved" : "terms.form.launchWarning", {
            start: formatDate(newStart),
            dateTime: registrationDateTime(scheduled),
          })}
        </AlertDescription>
      </Alert>
      <div className="mx-auto flex w-full max-w-66 flex-col gap-2">
        <DateCalendar
          mode="single"
          required
          isCompact
          isDisabled={isPending}
          selected={isoToLocalDate(launch.date)}
          onSelect={(day) => launch.change("date", localDateToIso(day))}
          className="w-full border-0 bg-transparent p-0"
          month={month}
          onMonthChange={setMonth}
          startMonth={today}
          endMonth={to ?? from}
          min={today}
          today={today}
          max={max}
          unavailablePeriod={to ? { from, to } : undefined}
          footer={
            <LaunchCalendarNote
              term={term}
              isNewTerm={launch.isNewTerm}
            />
          }
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-time`}>{t("registration.timeLabel")}</Label>
        <TimeSelect
          id={`${id}-time`}
          required
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={t("registration.timePlaceholder")}
          disabled={isPending}
          // Only the date is wrong when it falls outside the allowed days.
          aria-invalid={
            Boolean(launch.error) &&
            !launch.hasDayPassed &&
            launch.error !== "REGISTRATION_AFTER_TERM_START"
          }
          aria-describedby={message ? `${id}-error ${id}-zone` : `${id}-zone`}
          value={launch.time}
          onChange={(value) => launch.change("time", value)}
        />
      </div>
      {message && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-sm text-field-error"
        >
          {message}
        </p>
      )}
      <p
        id={`${id}-zone`}
        className="text-sm text-muted-foreground"
      >
        {t("registration.timeZone")}
      </p>
    </>
  )
}
