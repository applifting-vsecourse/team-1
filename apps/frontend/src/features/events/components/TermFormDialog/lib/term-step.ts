import { isIsoDate } from "@/lib/date-input"

import type { EventTerm } from "@/features/events/api/terms"
import { hasTermBegun } from "@/features/events/lib/payment-date"
import { pragueLaunchFields } from "@/features/events/lib/registration-launch"

export type TermStep = "single" | "period" | "due" | "launch"

export function termStep(
  isPaymentDateFixed: boolean,
  term: Pick<EventTerm, "startsOn" | "paymentDueOn"> | null,
  startsOn: string,
  isOnSecondStep: boolean,
  isNewLaunchNeeded = false,
): TermStep {
  if (!term) {
    if (!isNewLaunchNeeded) return "single"
    return isOnSecondStep ? "launch" : "period"
  }
  if (
    !isPaymentDateFixed ||
    startsOn === term.startsOn ||
    !isIsoDate(startsOn) ||
    hasTermBegun(startsOn) ||
    (term.paymentDueOn && term.paymentDueOn < startsOn)
  ) {
    return "single"
  }
  return isOnSecondStep ? "due" : "period"
}

/** A new term that begins on or before the scheduled launch day forces a new one (D-387). */
export function isLaunchTooLate(
  event:
    { scheduledRegistrationAt: string | null; registrationLaunchedAt: string | null } | undefined,
  startsOn: string,
) {
  const scheduled = event?.scheduledRegistrationAt
  if (!scheduled || event.registrationLaunchedAt) return false
  if (!isIsoDate(startsOn) || hasTermBegun(startsOn)) return false
  return pragueLaunchFields(new Date(scheduled)).date >= startsOn
}

export function haveDatesChanged(
  term: Pick<EventTerm, "startsOn" | "endsOn"> | null,
  startsOn: string,
  endsOn: string,
) {
  return Boolean(
    term &&
    isIsoDate(startsOn) &&
    isIsoDate(endsOn) &&
    startsOn <= endsOn &&
    (startsOn !== term.startsOn || endsOn !== term.endsOn),
  )
}
