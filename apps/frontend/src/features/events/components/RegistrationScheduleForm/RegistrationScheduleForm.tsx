import { useId } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
import { TimeSelect } from "@/components/molecules/TimeSelect"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

import type { OrganizerEvent } from "@/features/events/api/events"
import { LaunchCalendarNote } from "@/features/events/components/LaunchCalendarNote"
import { RegistrationLaunchDialog } from "@/features/events/components/RegistrationLaunchDialog"
import { useRegistrationScheduleForm } from "@/features/events/components/RegistrationScheduleForm/hooks/useRegistrationScheduleForm"
import { canLaunchNow } from "@/features/events/lib/registration-launch"

export function RegistrationScheduleForm({
  event,
  finishEditing,
}: {
  event: OrganizerEvent
  finishEditing: () => void
}) {
  const { t } = useTranslation("events")
  const id = useId()
  const scheduled = event.scheduledRegistrationAt
  const {
    date,
    time,
    message,
    isTimeInvalid,
    today,
    refreshToday,
    upcoming,
    latest,
    isPending,
    change,
    submit,
  } = useRegistrationScheduleForm(event, finishEditing)
  const description = message ? `${id}-error ${id}-zone` : `${id}-zone`

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor={`${id}-date`}>{t("registration.dateLabel")}</Label>
          <div onClickCapture={refreshToday}>
            <DateField
              id={`${id}-date`}
              required
              disabled={isPending}
              aria-invalid={Boolean(message)}
              aria-describedby={description}
              value={date}
              min={today}
              // Without a term the field's default span of years would cap the picker.
              max={latest ?? "9999-12-31"}
              unavailablePeriod={upcoming}
              footer={
                upcoming || event.terms.length === 0 ? (
                  <LaunchCalendarNote term={upcoming} />
                ) : undefined
              }
              onChange={(value) => change("date", value)}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor={`${id}-time`}>{t("registration.timeLabel")}</Label>
          <TimeSelect
            id={`${id}-time`}
            required
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={t("registration.timePlaceholder")}
            disabled={isPending}
            aria-invalid={isTimeInvalid}
            aria-describedby={description}
            value={time}
            onChange={(value) => change("time", value)}
          />
        </div>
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
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {scheduled ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={finishEditing}
            disabled={isPending}
          >
            {t("registration.back")}
          </Button>
        ) : canLaunchNow(event) ? (
          <RegistrationLaunchDialog eventId={event.id} />
        ) : null}
        <PendingButton
          type="submit"
          size="lg"
          isPending={isPending}
        >
          {t(scheduled ? "registration.saveChanges" : "registration.schedule")}
        </PendingButton>
      </div>
    </form>
  )
}
