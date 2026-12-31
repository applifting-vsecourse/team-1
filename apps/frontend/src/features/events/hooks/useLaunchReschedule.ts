import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"

import { eventQueryOptions } from "@/features/events/api/events"
import { hasTermBegun } from "@/features/events/lib/payment-date"
import {
  checkLaunchTime,
  isLaunchTooLate,
  nearestUpcomingTerm,
  pragueLaunchFields,
  type LaunchTimeError,
} from "@/features/events/lib/registration-launch"

type Period = { startsOn: string; endsOn: string }

const TIME_ERRORS = ["REGISTRATION_INVALID_TIME", "REGISTRATION_TIME_IN_PAST"]

/** The new launch time asked for when added or moved terms overtake the scheduled launch. */
export function useLaunchReschedule({
  eventId,
  newTerms,
  movedTerm,
  isEnabled,
}: {
  eventId: string
  /** The terms about to be written, with their new dates. */
  newTerms: Period[]
  movedTerm?: { id: string; startsOn: string }
  /** Whether the event is worth loading; what is already loaded counts either way. */
  isEnabled: boolean
}) {
  const event = useQuery({ ...eventQueryOptions(eventId), enabled: isEnabled })
  const [values, setValues] = useState<{ date: string; time: string | null }>({
    date: "",
    time: null,
  })
  const [error, setError] = useState<LaunchTimeError | null>(null)

  const scheduled = event.data?.scheduledRegistrationAt
  // The planned time of day stays until the organizer types another one.
  const time = values.time ?? (scheduled ? pragueLaunchFields(new Date(scheduled)).time : "")
  const others = (event.data?.terms ?? []).filter(({ id }) => id !== movedTerm?.id)
  // Somebody else may have moved the edited term since the dialog opened.
  const previousStart =
    event.data?.terms.find(({ id }) => id === movedTerm?.id)?.startsOn ?? movedTerm?.startsOn
  // Only a new term, a move to an earlier day or back from a begun one can overtake (D-400).
  const overtaking = newTerms.filter(
    ({ startsOn }) => !previousStart || startsOn < previousStart || hasTermBegun(previousStart),
  )
  const terms = [...others, ...newTerms]
  const limitingTerm = nearestUpcomingTerm(terms)
  const newStart = nearestUpcomingTerm(newTerms)?.startsOn

  return {
    isNeeded: isLaunchTooLate(
      event.data,
      overtaking.map(({ startsOn }) => startsOn),
    ),
    date: values.date,
    time,
    scheduled,
    newStart,
    limitingTerm,
    isMove: Boolean(movedTerm),
    isNewTerm: !movedTerm && newTerms.some((term) => term === limitingTerm),
    error,
    /**
     * Sent even when a background refetch has taken the step away, so the server refuses the
     * write instead of the chosen time being dropped.
     */
    chosen: values.date ? { registrationAt: `${values.date}T${time}` } : undefined,
    change(field: "date" | "time", value: string) {
      setValues((previous) => ({ ...previous, [field]: value }))
      setError(null)
    },
    /** Entering or leaving the step: the dates may have changed since the day was picked. */
    reset() {
      setValues((previous) => ({ ...previous, date: "" }))
      setError(null)
    },
    /** What to send with the terms, or `null` after showing what is wrong. */
    check() {
      const checked = checkLaunchTime(values.date, time, terms)
      if ("error" in checked) {
        setError(checked.error)
        return null
      }
      return { registrationAt: checked.scheduledFor }
    },
    /**
     * Somebody else changed the launch or the terms meanwhile; load it so the next try matches.
     * Not for an outage, which has nothing to add, nor for a wrong date or time, which the
     * organizer fixes where they typed it.
     */
    reload(failure: Error) {
      const code = apiErrorCode(failure)
      if (!code?.startsWith("REGISTRATION_") || TIME_ERRORS.includes(code)) return false
      setValues((previous) => ({ ...previous, date: "" }))
      void event.refetch()
      return true
    },
  }
}

export type LaunchReschedule = ReturnType<typeof useLaunchReschedule>
