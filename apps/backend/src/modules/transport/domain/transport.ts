import { isEditWindowOpen } from "@/modules/applications/domain/edit-window"
import type { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"

/** A ride with a place and time of departure, or "own transport": the participant gets there alone. */
export type TransportKind = "SCHEDULED" | "OWN"

/** The organizations are Czech: a departure counts for the calendar day of this zone. */
const TIME_ZONE = "Europe/Prague"

export type TransportInput = {
  /** Empty for own transport: the frontend translates it. */
  name: string
  departurePlace: string | null
  departureAt: Date | null
  /** Free text for the participant: address, where to park, what to bring. */
  instructions: string | null
}

export type TransportOption = TransportInput & { id: string; kind: TransportKind }

export type TransportSummary = TransportOption & {
  /** Participants with an active term of this transport that chose it. */
  participantsCount: number
}

export type TermInfo = {
  termId: string
  termName: string | null
  /** ISO dates, e.g. "2027-07-12". */
  startsOn: string
  endsOn: string
}

export type TermTransport = TermInfo & {
  transports: TransportSummary[]
}

export type EventTransport = {
  eventName: string
  terms: TermTransport[]
}

export type StayChange = {
  applicationId: string
  name: string
  kind: "ARRIVAL" | "DEPARTURE"
  at: Date
}

type StayChangeSource = {
  applicationId: string
  application: { firstName: string; lastName: string }
  status: ApplicationTermStatus
  lateArrivalAt: Date | null
  earlyDepartureAt: Date | null
}

/** Transport reports count confirmed applications through the last day in Prague, then archived ones. */
export function transportReportStatus(endsOn: Date, today: Date): "CONFIRMED" | "ARCHIVED" {
  return isEditWindowOpen(endsOn, today) ? "CONFIRMED" : "ARCHIVED"
}

/** D-239: confirmed through the last day in Prague, archived on later days. */
export function stayChangesForTerm(
  rows: StayChangeSource[],
  endsOn: Date,
  today: Date,
): StayChange[] {
  const status = transportReportStatus(endsOn, today)
  return rows
    .filter((row) => row.status === status)
    .flatMap(({ applicationId, application, lateArrivalAt, earlyDepartureAt }) => {
      const person = { applicationId, name: fullName(application.firstName, application.lastName) }
      const changes: StayChange[] = []
      if (lateArrivalAt) changes.push({ ...person, kind: "ARRIVAL", at: lateArrivalAt })
      if (earlyDepartureAt) changes.push({ ...person, kind: "DEPARTURE", at: earlyDepartureAt })
      return changes
    })
    .sort(
      (a, b) =>
        a.at.getTime() - b.at.getTime() ||
        a.name.localeCompare(b.name, "cs") ||
        a.applicationId.localeCompare(b.applicationId),
    )
}

export type TransportParticipant = {
  applicationId: string
  name: string
  email: string
  phone: string | null
}

export type TransportParticipants = TermInfo & {
  /** Empty for own transport (the frontend translates it). */
  name: string
  kind: TransportKind
  participants: TransportParticipant[]
}

export type ApplicationTransport = {
  participantName: string
  eventName: string
  terms: (TermInfo & {
    status: string
    selectedTransportId: string | null
    /** The term is not over, so the transport can still be chosen (D-192). */
    isEditable: boolean
    options: TransportOption[]
  })[]
}

/** The name `Adam Dvořák` of a participant, as in the lists. */
export const fullName = (firstName: string, lastName: string): string => `${firstName} ${lastName}`

/** The calendar day (`2027-07-12`) of an instant in Czech time. */
export function departureDay(departureAt: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(departureAt)
}

/** A bus must not leave after the last day of the term; the day itself is fine. */
export function isDepartureWithinTerm(departureAt: Date, termEndsOn: string): boolean {
  return departureDay(departureAt) <= termEndsOn
}

/**
 * What is stored for a transport of this kind: a ride needs a name, a place and a time (`null`
 * when one is missing), own transport keeps only the instructions.
 */
export function normalizeInput(
  kind: TransportKind,
  input: Partial<TransportInput>,
): TransportInput | null {
  const instructions = input.instructions?.trim() || null
  if (kind === "OWN") return { name: "", departurePlace: null, departureAt: null, instructions }
  const { name, departurePlace, departureAt } = input
  if (!name || !departurePlace || !departureAt) return null
  return { name, departurePlace, departureAt, instructions }
}
