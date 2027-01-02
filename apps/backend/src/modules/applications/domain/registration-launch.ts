import { isOpenForTerms } from "./public-event"
import { EXPIRY_TIME_ZONE, todayInPrague } from "./waitlist-expiry"

export type RegistrationLaunch = {
  registrationScheduleChanged: boolean
  scheduledRegistrationAt: Date | null
  registrationLaunchedAt: Date | null
}

export function hasPublicRegistrationLink(state: RegistrationLaunch): boolean {
  return (
    state.registrationLaunchedAt !== null ||
    state.scheduledRegistrationAt !== null ||
    state.registrationScheduleChanged
  )
}

export function scheduleChanged(state: RegistrationLaunch, next: Date | null): boolean {
  return (
    state.registrationScheduleChanged ||
    (state.scheduledRegistrationAt !== null &&
      state.scheduledRegistrationAt.getTime() !== next?.getTime())
  )
}

type LaunchTerm = Parameters<typeof isOpenForTerms>[0][number]

export type RegistrationLaunchState = RegistrationLaunch & {
  evaluationModePending: boolean
  terms: LaunchTerm[]
}

export function canLaunchRegistration(state: RegistrationLaunchState, now: Date): boolean {
  return (
    state.registrationLaunchedAt === null &&
    isOpenForTerms(state.terms, state.evaluationModePending, todayInPrague(now))
  )
}

export function isRegistrationOverdue(state: RegistrationLaunch, now: Date): boolean {
  return state.scheduledRegistrationAt !== null && state.scheduledRegistrationAt <= now
}

export type RegistrationLaunchCommand = { launchNow: true } | { scheduledFor: string | null }

export type RegistrationLaunchRejection =
  | "REGISTRATION_ALREADY_LAUNCHED"
  | "REGISTRATION_NOT_READY"
  | "REGISTRATION_INVALID_TIME"
  | "REGISTRATION_TIME_IN_PAST"
  | "REGISTRATION_AFTER_TERM_START"
  | "REGISTRATION_SCHEDULE_CHANGED"

type LaunchDecision =
  | { kind: "launch"; rejection?: RegistrationLaunchRejection }
  | { kind: "schedule"; scheduledAt: Date | null }
  | { kind: "reject"; rejection: RegistrationLaunchRejection }

export function decideRegistrationLaunch(
  state: RegistrationLaunchState,
  command: RegistrationLaunchCommand,
  now: Date,
): LaunchDecision {
  if (state.registrationLaunchedAt) {
    return { kind: "reject", rejection: "REGISTRATION_ALREADY_LAUNCHED" }
  }
  const canLaunch = canLaunchRegistration(state, now)
  if (canLaunch && isRegistrationOverdue(state, now)) {
    return "launchNow" in command
      ? { kind: "launch" }
      : { kind: "launch", rejection: "REGISTRATION_ALREADY_LAUNCHED" }
  }
  if ("launchNow" in command) {
    return canLaunch ? { kind: "launch" } : { kind: "reject", rejection: "REGISTRATION_NOT_READY" }
  }
  if (command.scheduledFor === null) return { kind: "schedule", scheduledAt: null }

  return decideLaunchTime(command.scheduledFor, state.terms, now)
}

/** A launch is scheduled from today to the day before the nearest term that has not started (D-387). */
function decideLaunchTime(wallClock: string, terms: { startsOn: Date }[], now: Date) {
  const reject = (rejection: RegistrationLaunchRejection) => ({
    kind: "reject" as const,
    rejection,
  })
  const scheduledAt = parsePragueLaunchTime(wallClock)
  if (!scheduledAt) return reject("REGISTRATION_INVALID_TIME")
  if (scheduledAt <= now) return reject("REGISTRATION_TIME_IN_PAST")
  const today = todayInPrague(now)
  const launchDay = todayInPrague(scheduledAt)
  if (terms.some(({ startsOn }) => startsOn > today && launchDay >= startsOn)) {
    return reject("REGISTRATION_AFTER_TERM_START")
  }
  return { kind: "schedule" as const, scheduledAt }
}

/** A new launch time sent with a term write, and the schedule the organizer chose it against. */
export type LaunchChoice = { registrationAt?: string; previousRegistrationAt?: string }

/**
 * The one rule for every way of adding or moving a term: a launch that is not before a new start
 * has to move with it (D-400). `null`: the schedule stays as it is.
 */
export function decideLaunchForNewStarts(
  state: RegistrationLaunchState,
  newStarts: Date[],
  { registrationAt: scheduledFor, previousRegistrationAt }: LaunchChoice,
  now: Date,
) {
  const reject = (rejection: RegistrationLaunchRejection) => ({
    kind: "reject" as const,
    rejection,
  })
  const { scheduledRegistrationAt: scheduled, registrationLaunchedAt } = state
  // A time chosen against another schedule would silently overwrite somebody else's change.
  if (scheduledFor) {
    if (registrationLaunchedAt) return reject("REGISTRATION_ALREADY_LAUNCHED")
    if (scheduled?.getTime() !== Date.parse(previousRegistrationAt ?? "")) {
      return reject("REGISTRATION_SCHEDULE_CHANGED")
    }
  }
  const today = todayInPrague(now)
  const isTooLate =
    scheduled &&
    !registrationLaunchedAt &&
    newStarts.some((startsOn) => startsOn > today && todayInPrague(scheduled) >= startsOn)
  if (!isTooLate) {
    // A new time nothing asks for any more: say so, never drop it.
    return scheduledFor ? reject("REGISTRATION_SCHEDULE_CHANGED") : null
  }
  if (!scheduledFor) return reject("REGISTRATION_AFTER_TERM_START")
  const terms = [...state.terms, ...newStarts.map((startsOn) => ({ startsOn }))]
  return decideLaunchTime(scheduledFor, terms, now)
}

const pragueClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: EXPIRY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

function toWallClock(date: Date): string {
  const values = Object.fromEntries(
    pragueClock.formatToParts(date).map(({ type, value }) => [type, value]),
  )
  return `${values.year.padStart(4, "0")}-${values.month}-${values.day}T${values.hour}:${values.minute}`
}

/** Reject nonexistent spring times. At the autumn change use the first occurrence of a repeated time. */
export function parsePragueLaunchTime(wallClock: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(wallClock)) return null
  const assumedUtc = new Date(`${wallClock}:00.000Z`)
  if (Number.isNaN(+assumedUtc) || !assumedUtc.toISOString().startsWith(wallClock)) return null

  const oneDay = 86_400_000
  const candidates = [-oneDay, oneDay].map((delta) => {
    const sample = new Date(+assumedUtc + delta)
    const offset = +new Date(`${toWallClock(sample)}:00.000Z`) - +sample
    return new Date(+assumedUtc - offset)
  })
  return (
    candidates
      .filter((date) => Number.isFinite(+date) && toWallClock(date) === wallClock)
      .sort((a, b) => +a - +b)[0] ?? null
  )
}
