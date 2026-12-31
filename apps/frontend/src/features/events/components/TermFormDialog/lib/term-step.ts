import { isIsoDate } from "@/lib/date-input"

import type { EventTerm } from "@/features/events/api/terms"
import { hasTermBegun } from "@/features/events/lib/payment-date"

export type TermStep = "single" | "period" | "due"

export function termStep(
  isPaymentDateFixed: boolean,
  term: Pick<EventTerm, "startsOn" | "paymentDueOn"> | null,
  startsOn: string,
  isChoosingDue: boolean,
): TermStep {
  if (
    !isPaymentDateFixed ||
    !term ||
    startsOn === term.startsOn ||
    !isIsoDate(startsOn) ||
    hasTermBegun(startsOn) ||
    (term.paymentDueOn && term.paymentDueOn < startsOn)
  ) {
    return "single"
  }
  return isChoosingDue ? "due" : "period"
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
