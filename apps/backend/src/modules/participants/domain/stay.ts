import { fromPragueWallTime, toPragueWallTime } from "@/shared/domain/prague-wall-time"

/**
 * Later arrival and earlier departure of a participant in a term (US-143, D-239).
 * Meal counts in the kitchen report use these times (D-239).
 *
 * The participant types Prague wall time, `yyyy-MM-ddTHH:mm` (see `prague-wall-time`).
 */
export type StayInput = {
  /** Wall time `yyyy-MM-ddTHH:mm`, or `null` when not given. */
  lateArrival: string | null
  earlyDeparture: string | null
}

export type StayDecision =
  | { kind: "ok"; lateArrivalAt: Date | null; earlyDepartureAt: Date | null }
  | { kind: "invalid" }
  | { kind: "arrival_outside_term" }
  | { kind: "departure_outside_term" }
  | { kind: "departure_not_after_arrival" }

type StoredStay = { lateArrivalAt: Date | null; earlyDepartureAt: Date | null }

function isOutsideTerm(wall: string, period: { startsOn: string; endsOn: string }): boolean {
  const day = wall.slice(0, 10)
  return day < period.startsOn || day > period.endsOn
}

/** Clears each stored value independently, using the same inclusive Prague days as input validation. */
export function trimStayToTerm(
  stay: StoredStay,
  period: { startsOn: string; endsOn: string },
): StoredStay {
  const keep = (value: Date | null) =>
    value && isOutsideTerm(toPragueWallTime(value), period) ? null : value
  return { lateArrivalAt: keep(stay.lateArrivalAt), earlyDepartureAt: keep(stay.earlyDepartureAt) }
}

/** Checks the two values against the term's days (inclusive) and against each other. */
export function decideStay(input: StayInput, term: { startsOn: Date; endsOn: Date }): StayDecision {
  const arrival = input.lateArrival === null ? null : fromPragueWallTime(input.lateArrival)
  const departure = input.earlyDeparture === null ? null : fromPragueWallTime(input.earlyDeparture)
  if ((input.lateArrival !== null && !arrival) || (input.earlyDeparture !== null && !departure)) {
    return { kind: "invalid" }
  }
  const period = {
    startsOn: term.startsOn.toISOString().slice(0, 10),
    endsOn: term.endsOn.toISOString().slice(0, 10),
  }
  if (input.lateArrival !== null && isOutsideTerm(input.lateArrival, period)) {
    return { kind: "arrival_outside_term" }
  }
  if (input.earlyDeparture !== null && isOutsideTerm(input.earlyDeparture, period)) {
    return { kind: "departure_outside_term" }
  }
  if (arrival && departure && departure.getTime() <= arrival.getTime()) {
    return { kind: "departure_not_after_arrival" }
  }
  return { kind: "ok", lateArrivalAt: arrival, earlyDepartureAt: departure }
}
