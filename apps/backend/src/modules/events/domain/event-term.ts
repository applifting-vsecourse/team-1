/** A term of an event as the organizer sees it (US-13). Dates are ISO `2027-07-04`. */
export type EventTerm = {
  id: string
  eventId: string
  /** Optional (D-053): null for a term known by its dates only. */
  name: string | null
  startsOn: string
  endsOn: string
  paymentDueOn: string | null
  priceCzk: number
  roomMode: "GENDERED" | "SHARED"
  roomCount: number
  /** All beds of the term's own rooms (US-99). */
  capacity: number
  confirmedCount: number
  /** Beds taken by the organizing team (D-372). */
  teamCount: number
  waitlistedCount: number
  /** Applications waiting for the organizer's decision (manual evaluation mode, US-102). */
  toEvaluateCount: number
  cancelledAt: Date | null
  cancelReason: string | null
}

export type TermInput = {
  name?: string | null
  startsOn: string
  endsOn: string
  priceCzk: number
}

export type NewTermInput = TermInput & { paymentDueOn?: string }

/** The end may be the start day (a one-day term), but never earlier. ISO dates compare as text. */
export function isValidTermPeriod(startsOn: string, endsOn: string): boolean {
  // `2027-13-01` matches the pattern but is an Invalid Date, whose toISOString() throws.
  const isDate = (value: string): boolean => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(value)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }
  return isDate(startsOn) && isDate(endsOn) && endsOn >= startsOn
}

/**
 * D-297: a term lasts at most one calendar year — the end is at the latest the same day a year after
 * the start (2027-07-01 → 2028-07-01); a start on 29 February may end on 28 February. Expects dates
 * that passed `isValidTermPeriod`. The start itself is not limited.
 */
export function isWithinMaxTermLength(startsOn: string, endsOn: string): boolean {
  const [year, month, day] = startsOn.split("-").map(Number)
  const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
  const lastDay = month === 2 && !isLeap(year + 1) ? 28 : day
  const latest = (year + 1) * 10_000 + month * 100 + Math.min(day, lastDay)
  // Compared as numbers: the year after 9999 has five digits and text comparison would fail.
  return Number(endsOn.replace(/-/g, "")) <= latest
}

/** Chronological order: by start, then end, then id — never by name, which a term may not have. */
export function sortTerms<T extends Pick<EventTerm, "id" | "startsOn" | "endsOn">>(
  terms: T[],
): T[] {
  return [...terms].sort(
    (a, b) =>
      a.startsOn.localeCompare(b.startsOn) ||
      a.endsOn.localeCompare(b.endsOn) ||
      a.id.localeCompare(b.id),
  )
}
