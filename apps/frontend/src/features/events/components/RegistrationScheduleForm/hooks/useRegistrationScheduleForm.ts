import { useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"

import { translatedErrorMessage } from "@/lib/api-client"
import { formatDate, formatDayMonth } from "@/lib/date"
import { todayIsoInAppZone } from "@/lib/date-input"

import type { OrganizerEvent } from "@/features/events/api/events"
import { useRegistrationLaunch } from "@/features/events/hooks/useRegistrationLaunch"
import { latestPaymentDate } from "@/features/events/lib/payment-date"
import {
  checkLaunchTime,
  nearestUpcomingTerm,
  pragueLaunchFields,
  type LaunchTimeError,
} from "@/features/events/lib/registration-launch"

export function useRegistrationScheduleForm(event: OrganizerEvent, finishEditing: () => void) {
  const { t } = useTranslation("events")
  const { t: errorText } = useTranslation("errors")
  const [values, setValues] = useState(() =>
    event.scheduledRegistrationAt
      ? pragueLaunchFields(new Date(event.scheduledRegistrationAt))
      : { date: "", time: "" },
  )
  const [error, setError] = useState<LaunchTimeError | null>(null)
  const mutation = useRegistrationLaunch(event.id)
  // Read again when the calendar opens: the form can stay open over midnight.
  const [today, setToday] = useState(todayIsoInAppZone)
  const upcoming = nearestUpcomingTerm(event.terms, today)
  const latest = upcoming && latestPaymentDate(upcoming.startsOn)

  function rangeMessage() {
    if (!upcoming || !latest) return errorText("REGISTRATION_AFTER_TERM_START")
    const isSameYear = today.slice(0, 4) === latest.slice(0, 4)
    return t("registration.dateOutOfRange", {
      from: isSameYear ? formatDayMonth(today) : formatDate(today),
      to: formatDate(latest),
      start: formatDate(upcoming.startsOn),
    })
  }

  const message = error
    ? error === "REGISTRATION_AFTER_TERM_START"
      ? rangeMessage()
      : errorText(error)
    : mutation.error
      ? (translatedErrorMessage(mutation.error) ?? t("registration.saveFailed"))
      : ""

  function change(field: keyof typeof values, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }))
    setError(null)
    mutation.reset()
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const checked = checkLaunchTime(values.date, values.time, event.terms)
    if ("error" in checked) {
      setError(checked.error)
      return
    }
    setError(null)
    mutation.mutate(checked, { onSuccess: finishEditing })
  }

  return {
    ...values,
    message,
    // Only the date is wrong when it falls outside the allowed days.
    isTimeInvalid: Boolean(message) && error !== "REGISTRATION_AFTER_TERM_START",
    today,
    refreshToday: () => setToday(todayIsoInAppZone()),
    upcoming,
    latest,
    isPending: mutation.isPending,
    change,
    submit,
  }
}
