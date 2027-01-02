import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"

import { eventQueryOptions } from "@/features/events/api/events"
import { usePragueToday } from "@/features/events/hooks/usePragueToday"
import { hasTermBegun } from "@/features/events/lib/payment-date"
import {
  checkLaunchTime,
  currentLaunchError,
  isLaunchTooLate,
  nearestUpcomingTerm,
  pragueLaunchFields,
  type LaunchTimeError,
} from "@/features/events/lib/registration-launch"

type Period = { startsOn: string; endsOn: string }

type Values = {
  date: string
  /** As typed; `null` while the organizer has not touched the field. */
  time: string | null
  /** The schedule on screen when the organizer started choosing. */
  shown: { scheduled: string; time: string } | null
}

const isTimeError = (code: string | undefined): code is LaunchTimeError =>
  code === "REGISTRATION_INVALID_TIME" || code === "REGISTRATION_TIME_IN_PAST"

/** A rejection the organizer fixes in the time field, so the step shows it there. */
export function launchTimeError(failure: Error | null) {
  const code = apiErrorCode(failure)
  return isTimeError(code) ? code : null
}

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
  // Every step and limit of both dialogs depends on the day, and they can stay open over midnight.
  const today = usePragueToday()
  const [values, setValues] = useState<Values>({ date: "", time: null, shown: null })
  const [shownError, setError] = useState<LaunchTimeError | null>(null)

  const scheduled = event.data?.scheduledRegistrationAt
  const planned = scheduled ? pragueLaunchFields(new Date(scheduled)).time : ""
  // Once the organizer starts choosing, a background reload no longer changes what is sent.
  const time = values.time ?? values.shown?.time ?? planned
  const others = (event.data?.terms ?? []).filter(({ id }) => id !== movedTerm?.id)
  // Somebody else may have changed the edited term since the dialog opened.
  const currentTerm = event.data?.terms.find(({ id }) => id === movedTerm?.id)
  const previousStart = currentTerm?.startsOn ?? movedTerm?.startsOn
  // Only a new term, a move to an earlier day or back from a begun one can overtake (D-400).
  const overtaking = newTerms.filter(
    ({ startsOn }) =>
      !previousStart || startsOn < previousStart || hasTermBegun(previousStart, today),
  )
  const terms = [...others, ...newTerms]
  const limitingTerm = nearestUpcomingTerm(terms, today)
  const newStart = nearestUpcomingTerm(newTerms, today)?.startsOn
  // The dialog stayed open over midnight: such a day is neither sent nor a sign of a changed plan.
  const hasDayPassed = Boolean(values.date) && values.date < today

  return {
    isNeeded: isLaunchTooLate(
      event.data,
      overtaking.map(({ startsOn }) => startsOn),
      today,
    ),
    today,
    currentTerm,
    date: hasDayPassed ? "" : values.date,
    /** The chosen day is over; the organizer is told and picks a new one if it is still needed. */
    hasDayPassed,
    time,
    scheduled,
    newStart,
    limitingTerm,
    isMove: Boolean(movedTerm),
    isNewTerm: !movedTerm && newTerms.some((term) => term === limitingTerm),
    error: currentLaunchError(shownError, values.date, today, limitingTerm),
    /**
     * Sent even when a background refetch has taken the step away, so the server refuses the
     * write instead of the chosen time being dropped.
     */
    chosen:
      values.date && !hasDayPassed && values.shown
        ? {
            registrationAt: `${values.date}T${time}`,
            previousRegistrationAt: values.shown.scheduled,
          }
        : undefined,
    change(field: "date" | "time", value: string) {
      const shown = values.shown ?? (scheduled ? { scheduled, time: planned } : null)
      setValues((previous) => ({ ...previous, [field]: value, shown }))
      setError(null)
    },
    /** Entering or leaving the step: the dates may have changed since the day was picked. */
    reset() {
      setValues((previous) => ({ ...previous, date: "", shown: null }))
      setError(null)
    },
    /** What to send with the terms, or `null` after showing what is wrong. */
    check() {
      const checked = checkLaunchTime(values.date, time, terms)
      if ("error" in checked) {
        setError(checked.error)
        return null
      }
      // A day can only have been picked with a schedule on screen.
      return {
        registrationAt: checked.scheduledFor,
        previousRegistrationAt: values.shown!.scheduled,
      }
    },
    /**
     * Somebody else changed the launch or the terms meanwhile; load it so the next try matches.
     * Not for an outage, which has nothing to add, nor for a wrong date or time, which the
     * organizer fixes where they typed it.
     */
    reload(failure: Error) {
      const code = apiErrorCode(failure)
      // A due date changed meanwhile; the fresh one brings the step that asks for a new one.
      if (code === "PAYMENT_DATES_REQUIRED") void event.refetch()
      if (!code?.startsWith("REGISTRATION_") || isTimeError(code)) return
      setValues((previous) => ({ ...previous, date: "", shown: null }))
      void event.refetch()
    },
  }
}

export type LaunchReschedule = ReturnType<typeof useLaunchReschedule>
