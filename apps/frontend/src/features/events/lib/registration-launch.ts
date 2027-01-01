import { currentLanguage, i18n } from "@/i18n"
import { formatDate } from "@/lib/date"
import { isIsoDate, parseTimeInput, todayIsoInAppZone } from "@/lib/date-input"

import type { OrganizerEvent } from "@/features/events/api/events"

export const REGISTRATION_SCHEDULE_ANCHOR = "registration-schedule"

const pragueTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Prague",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export function pragueLaunchFields(date: Date) {
  return { date: todayIsoInAppZone(date), time: pragueTime.format(date) }
}

export function registrationDate(instant: string) {
  return formatDate(pragueLaunchFields(new Date(instant)).date)
}

export function registrationDateTime(instant: string) {
  const instantDate = new Date(instant)
  const { date, time } = pragueLaunchFields(instantDate)
  return i18n.t("events:registration.dateTime", {
    date: formatDate(date),
    time: currentLanguage() === "cs" ? time.replace(/^0/, "") : time,
  })
}

/**
 * The nearest term that has not started: a launch is scheduled before it (D-387). The server
 * checks the same rule in `decideLaunchTime`.
 */
export function nearestUpcomingTerm<T extends { startsOn: string }>(
  terms: T[],
  today = todayIsoInAppZone(),
): T | undefined {
  return terms
    .filter(({ startsOn }) => startsOn > today)
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn))[0]
}

/** From today on; with an upcoming term only to the day before it. */
export const isLaunchDayAllowed = (
  date: string,
  today: string,
  upcoming: { startsOn: string } | undefined,
) => date >= today && (!upcoming || date < upcoming.startsOn)

/** A shown range error ends once the day or the terms move on and the chosen day is allowed. */
export const currentLaunchError = (
  shown: LaunchTimeError | null,
  date: string,
  today: string,
  upcoming: { startsOn: string } | undefined,
): LaunchTimeError | null => {
  if (shown !== "REGISTRATION_AFTER_TERM_START") return shown
  if (isLaunchDayAllowed(date, today, upcoming)) return null
  // Without an upcoming term there is no range to name: the day is simply over.
  return upcoming ? shown : "REGISTRATION_TIME_IN_PAST"
}

export type LaunchTimeError =
  "REGISTRATION_INVALID_TIME" | "REGISTRATION_TIME_IN_PAST" | "REGISTRATION_AFTER_TERM_START"

export function checkLaunchTime(
  date: string,
  time: string,
  terms: { startsOn: string }[],
  at = new Date(),
): { scheduledFor: string } | { error: LaunchTimeError } {
  const parsedTime = parseTimeInput(time)
  if (!isIsoDate(date) || !parsedTime) return { error: "REGISTRATION_INVALID_TIME" }
  const now = pragueLaunchFields(at)
  const upcoming = nearestUpcomingTerm(terms, now.date)
  if (!isLaunchDayAllowed(date, now.date, upcoming)) {
    return { error: upcoming ? "REGISTRATION_AFTER_TERM_START" : "REGISTRATION_TIME_IN_PAST" }
  }
  const scheduledFor = `${date}T${parsedTime}`
  if (scheduledFor <= `${now.date}T${now.time}`) return { error: "REGISTRATION_TIME_IN_PAST" }
  return { scheduledFor }
}

/**
 * A new start on or before the scheduled launch day forces a new launch time (D-400); the one
 * check behind the second step of adding, duplicating and moving a term.
 */
export function isLaunchTooLate(
  event:
    { scheduledRegistrationAt: string | null; registrationLaunchedAt: string | null } | undefined,
  newStarts: string[],
  today = todayIsoInAppZone(),
) {
  const scheduled = event?.scheduledRegistrationAt
  if (!scheduled || event.registrationLaunchedAt) return false
  const launchDay = pragueLaunchFields(new Date(scheduled)).date
  return newStarts.some(
    (startsOn) => isIsoDate(startsOn) && startsOn > today && launchDay >= startsOn,
  )
}

export function canLaunchNow(event: OrganizerEvent) {
  return event.missing.length === 0 && !event.allTermsStarted
}
