import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"

import { eventQueryOptions } from "@/features/events/api/events"
import {
  checkLaunchTime,
  isLaunchTooLate,
  nearestUpcomingTerm,
  pragueLaunchFields,
  type LaunchTimeError,
} from "@/features/events/lib/registration-launch"

type Period = { startsOn: string; endsOn: string }

/** The new launch time asked for when added or moved terms overtake the scheduled launch. */
export function useLaunchReschedule({
  eventId,
  newTerms,
  movedTermId,
  isEnabled,
}: {
  eventId: string
  /** The terms about to be written, with their new dates. */
  newTerms: Period[]
  movedTermId?: string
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
  const others = (event.data?.terms ?? []).filter(({ id }) => id !== movedTermId)
  const terms = [...others, ...newTerms]
  const limitingTerm = nearestUpcomingTerm(terms)
  const newStart = nearestUpcomingTerm(newTerms)?.startsOn

  return {
    isNeeded:
      isEnabled &&
      isLaunchTooLate(
        event.data,
        newTerms.map(({ startsOn }) => startsOn),
      ),
    date: values.date,
    time,
    scheduled,
    newStart,
    limitingTerm,
    isMove: Boolean(movedTermId),
    isNewTerm: !movedTermId && newTerms.some((term) => term === limitingTerm),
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
     * Somebody else changed the launch meanwhile; load it so the next try matches. Only for these
     * errors: a refetch during an outage has nothing to add.
     */
    reload(failure: Error) {
      if (!apiErrorCode(failure)?.startsWith("REGISTRATION_")) return false
      setValues((previous) => ({ ...previous, date: "" }))
      void event.refetch()
      return true
    },
  }
}

export type LaunchReschedule = ReturnType<typeof useLaunchReschedule>
