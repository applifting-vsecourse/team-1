import { isIsoDate } from "@/lib/date-input"

import type { EventTerm } from "@/features/events/api/terms"
import { hasTermBegun } from "@/features/events/lib/payment-date"

export type TermStep = "single" | "period" | "due" | "launch"

/** The steps of the dialog: the period, then whatever the new start makes necessary. */
export function termSteps(
  isPaymentDateFixed: boolean,
  term: Pick<EventTerm, "startsOn" | "paymentDueOn"> | null,
  startsOn: string,
  isLaunchNeeded = false,
  today?: string,
): TermStep[] {
  const isDueNeeded = Boolean(
    isPaymentDateFixed &&
    term &&
    startsOn !== term.startsOn &&
    isIsoDate(startsOn) &&
    !hasTermBegun(startsOn, today) &&
    !(term.paymentDueOn && term.paymentDueOn < startsOn),
  )
  if (!isDueNeeded && !isLaunchNeeded) return ["single"]
  return [
    "period",
    ...(isDueNeeded ? (["due"] as const) : []),
    ...(isLaunchNeeded ? (["launch"] as const) : []),
  ]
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
