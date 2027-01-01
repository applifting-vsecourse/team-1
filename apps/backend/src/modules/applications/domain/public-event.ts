import type { RegistrationLaunch } from "./registration-launch"
import { termAcceptsSelection } from "./term-selection-window"

export type PublicTerm = {
  id: string
  name: string | null
  /** ISO date, `2027-07-04`. */
  startsOn: string
  endsOn: string
  priceCzk: number
}

/** What an applicant sees on the public form — nothing about the organization's internals. */
export type PublicEvent = RegistrationLaunch & {
  registrationPaused: boolean
  name: string
  description: string | null
  location: string | null
  terms: PublicTerm[]
}

export type MissingForApplications = "TERM" | "ROOM" | "EVALUATION_MODE"

export type ApplicationReadiness = {
  termCount: number
  termsWithoutRooms: number
  evaluationModePending: boolean
}

/**
 * What an event still lacks before its application link works: at least one
 * term (every term has a price, `Term.priceCzk`) and at least one room in
 * every term, which gives the term its capacity (docs/PROJEKT.md, section 5,
 * D-052). "ROOM" means some term has no room yet. "EVALUATION_MODE" means the
 * organizer has not chosen the evaluation mode yet (US-560): a new event has
 * none until they choose or confirm one.
 */
export function missingForApplications(counts: ApplicationReadiness): MissingForApplications[] {
  const missing: MissingForApplications[] = []
  if (counts.termCount === 0) missing.push("TERM")
  if (counts.termsWithoutRooms > 0) missing.push("ROOM")
  if (counts.evaluationModePending) missing.push("EVALUATION_MODE")
  return missing
}

/**
 * The application link works once the event has at least one term and every
 * term has a price and at least one room (docs/PROJEKT.md, section 5) and the
 * organizer has chosen the evaluation mode (US-560). Until then it answers like
 * an unknown link; adding a term without rooms closes it again.
 */
export function isOpenForApplications(counts: ApplicationReadiness): boolean {
  return missingForApplications(counts).length === 0
}

/** The public form needs a complete setup and at least one term still accepting applicants. */
export function isOpenForTerms(
  terms: { startsOn: Date; endsOn: Date; roomCount: number }[],
  evaluationModePending: boolean,
  today: Date,
): boolean {
  return (
    isOpenForApplications({
      termCount: terms.length,
      termsWithoutRooms: terms.filter((term) => term.roomCount === 0).length,
      evaluationModePending,
    }) && terms.some((term) => termAcceptsSelection(term, today, false))
  )
}
