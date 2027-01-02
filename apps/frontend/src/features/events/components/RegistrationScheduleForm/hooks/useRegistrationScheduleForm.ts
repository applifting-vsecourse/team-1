import { useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"

import { apiErrorCode, translatedErrorMessage } from "@/lib/api-client"
import { formatDate, formatDayMonth } from "@/lib/date"

import type { OrganizerEvent } from "@/features/events/api/events"
import { usePragueToday } from "@/features/events/hooks/usePragueToday"
import { useRegistrationLaunch } from "@/features/events/hooks/useRegistrationLaunch"
import { latestPaymentDate } from "@/features/events/lib/payment-date"
import {
  checkLaunchTime,
  currentLaunchError,
  isLaunchDayAllowed,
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
  const [shownError, setError] = useState<LaunchTimeError | null>(null)
  const mutation = useRegistrationLaunch(event.id)
  const [sentTerms, setSentTerms] = useState(event.terms)
  const today = usePragueToday()
  const upcoming = nearestUpcomingTerm(event.terms, today)
  const latest = upcoming && latestPaymentDate(upcoming.startsOn)
  // Once the loaded terms explain a server rejection, it is checked again like the local one.
  const isServerLate = apiErrorCode(mutation.error) === "REGISTRATION_AFTER_TERM_START"
  if (isServerLate && !shownError && !isLaunchDayAllowed(values.date, today, upcoming)) {
    setError("REGISTRATION_AFTER_TERM_START")
  }
  // After a reload with other terms the current limits decide, not the old rejection.
  const serverError =
    isServerLate && (shownError || event.terms !== sentTerms) ? null : mutation.error
  const error = currentLaunchError(shownError, values.date, today, upcoming)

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
    : serverError
      ? (translatedErrorMessage(serverError) ?? t("registration.saveFailed"))
      : ""

  const code = error ?? apiErrorCode(serverError)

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
    setSentTerms(event.terms)
    mutation.mutate(checked, { onSuccess: finishEditing })
  }

  return {
    ...values,
    message,
    // Only the date is wrong when it falls outside the allowed days.
    isTimeInvalid: Boolean(message) && code !== "REGISTRATION_AFTER_TERM_START",
    today,
    upcoming,
    latest,
    isPending: mutation.isPending,
    change,
    submit,
  }
}
