import { useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"

import { translatedErrorMessage } from "@/lib/api-client"
import { isIsoDate, parseTimeInput } from "@/lib/date-input"

import type { OrganizerEvent } from "@/features/events/api/events"
import { useRegistrationLaunch } from "@/features/events/hooks/useRegistrationLaunch"
import { pragueLaunchFields } from "@/features/events/lib/registration-launch"

type ScheduleError = "REGISTRATION_INVALID_TIME" | "REGISTRATION_TIME_IN_PAST"

export function useRegistrationScheduleForm(event: OrganizerEvent, finishEditing: () => void) {
  const { t } = useTranslation("events")
  const { t: errorText } = useTranslation("errors")
  const [values, setValues] = useState(() =>
    event.scheduledRegistrationAt
      ? pragueLaunchFields(new Date(event.scheduledRegistrationAt))
      : { date: "", time: "" },
  )
  const [error, setError] = useState<ScheduleError | null>(null)
  const mutation = useRegistrationLaunch(event.id)
  const message = error
    ? errorText(error)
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
    const { date, time } = values
    const parsedTime = parseTimeInput(time)
    if (!isIsoDate(date) || !parsedTime) {
      setError("REGISTRATION_INVALID_TIME")
      return
    }
    const now = pragueLaunchFields(new Date())
    const scheduledFor = `${date}T${parsedTime}`
    if (scheduledFor <= `${now.date}T${now.time}`) {
      setError("REGISTRATION_TIME_IN_PAST")
      return
    }
    setError(null)
    mutation.mutate({ scheduledFor }, { onSuccess: finishEditing })
  }

  return { ...values, message, isPending: mutation.isPending, change, submit }
}
