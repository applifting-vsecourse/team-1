import { useId, useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
import { TimeSelect } from "@/components/molecules/TimeSelect"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { translatedErrorMessage } from "@/lib/api-client"
import { isIsoDate, parseTimeInput } from "@/lib/date-input"

import type { OrganizerEvent } from "@/features/events/api/events"
import { RegistrationLaunchDialog } from "@/features/events/components/RegistrationLaunchDialog"
import { useRegistrationLaunch } from "@/features/events/hooks/useRegistrationLaunch"
import { canLaunchNow, pragueLaunchFields } from "@/features/events/lib/registration-launch"

export function RegistrationScheduleForm({
  event,
  finishEditing,
}: {
  event: OrganizerEvent
  finishEditing: () => void
}) {
  const { t } = useTranslation("events")
  const { t: errorText } = useTranslation("errors")
  const id = useId()
  const scheduled = event.scheduledRegistrationAt
  const initial = scheduled ? pragueLaunchFields(new Date(scheduled)) : null
  const [date, setDate] = useState(initial?.date ?? "")
  const [time, setTime] = useState(initial?.time ?? "")
  const [error, setError] = useState("")
  const mutation = useRegistrationLaunch(event.id)
  const message =
    error ||
    (mutation.error ? (translatedErrorMessage(mutation.error) ?? t("registration.saveFailed")) : "")
  const description = message ? `${id}-error ${id}-zone` : `${id}-zone`

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const parsedTime = parseTimeInput(time)
    if (!isIsoDate(date) || !parsedTime) {
      setError(errorText("REGISTRATION_INVALID_TIME"))
      return
    }
    const now = pragueLaunchFields(new Date())
    const scheduledFor = `${date}T${parsedTime}`
    if (scheduledFor <= `${now.date}T${now.time}`) {
      setError(errorText("REGISTRATION_TIME_IN_PAST"))
      return
    }
    setError("")
    mutation.mutate({ scheduledFor }, { onSuccess: finishEditing })
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor={`${id}-date`}>{t("registration.dateLabel")}</Label>
          <DateField
            id={`${id}-date`}
            required
            disabled={mutation.isPending}
            aria-invalid={Boolean(message)}
            aria-describedby={description}
            value={date}
            onChange={(value) => {
              setDate(value)
              setError("")
              mutation.reset()
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor={`${id}-time`}>{t("registration.timeLabel")}</Label>
          <TimeSelect
            id={`${id}-time`}
            required
            hasSuggestions={false}
            disabled={mutation.isPending}
            aria-invalid={Boolean(message)}
            aria-describedby={description}
            value={time}
            onChange={(value) => {
              setTime(value)
              setError("")
              mutation.reset()
            }}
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
            disabled={mutation.isPending}
          >
            {t("registration.back")}
          </Button>
        ) : canLaunchNow(event) ? (
          <RegistrationLaunchDialog eventId={event.id} />
        ) : null}
        <PendingButton
          type="submit"
          size="lg"
          isPending={mutation.isPending}
        >
          {t(scheduled ? "registration.saveChanges" : "registration.schedule")}
        </PendingButton>
      </div>
    </form>
  )
}
