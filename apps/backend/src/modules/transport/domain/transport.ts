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
  /** Seats of a ride, only informative; `null` when not given and for own transport. */
  capacity: number | null
}

/** What the participant chooses from: the capacity is for the organizer only. */
export type TransportOption = Omit<TransportInput, "capacity"> & {
  id: string
  kind: TransportKind
}

export type AbsenceReason = "LATE_ARRIVAL" | "EARLY_DEPARTURE" | "OWN_TRANSPORT" | "NOT_CHOSEN"

export type AbsentParticipant = {
  applicationId: string
  name: string
  /** `null` when the person has none or the phone was not read (only the printed list needs it). */
  phone: string | null
  reason: AbsenceReason
  /** The late arrival or early departure; `null` for the other reasons. */
  at: Date | null
}

type TransportReport = {
  capacity: number | null
  /** People over capacity; 0 while they fit, without a capacity or once the term is over. */
  exceededBy: number
  /** Participants of the term who will not be on this ride. */
  absent: AbsentParticipant[]
}

export type TransportSummary = TransportOption &
  TransportReport & {
    /** Participants with an active term of this transport that chose it. */
    participantsCount: number
    /** The same as `exceededBy` if one more person chose it: the organizer's warning before a choice. */
    exceededByNextChoice: number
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

export type TermStay = StayChangeSource & {
  application: { phone?: string | null }
  /** The kind of the chosen transport; `null` when none is chosen. */
  chosenKind: TransportKind | null
}

type TermDays = { startsOn: Date; endsOn: Date }

// Also the order of the list.
const absenceReasons: AbsenceReason[] = [
  "LATE_ARRIVAL",
  "EARLY_DEPARTURE",
  "OWN_TRANSPORT",
  "NOT_CHOSEN",
]

/**
 * A ride has no direction in the data: one that leaves on the last day of the term takes people
 * home, an earlier one brings them. A one-day term or a ride without a time can't be told apart,
 * so every reason counts there.
 */
function reasonsOfRide(departureAt: Date | null, term: TermDays): AbsenceReason[] {
  const lastDay = term.endsOn.toISOString().slice(0, 10)
  if (!departureAt || term.startsOn.getTime() === term.endsOn.getTime()) return absenceReasons
  return departureDay(departureAt) === lastDay
    ? ["EARLY_DEPARTURE"]
    : ["LATE_ARRIVAL", "OWN_TRANSPORT", "NOT_CHOSEN"]
}

function absenceOf(
  stay: TermStay,
  reasons: AbsenceReason[],
): Pick<AbsentParticipant, "reason" | "at"> | null {
  const applies: Record<AbsenceReason, boolean> = {
    LATE_ARRIVAL: stay.lateArrivalAt !== null,
    EARLY_DEPARTURE: stay.earlyDepartureAt !== null,
    OWN_TRANSPORT: stay.chosenKind === "OWN",
    NOT_CHOSEN: stay.chosenKind === null,
  }
  const reason = absenceReasons.find((item) => applies[item] && reasons.includes(item))
  if (!reason) return null
  const times: Partial<Record<AbsenceReason, Date | null>> = {
    LATE_ARRIVAL: stay.lateArrivalAt,
    EARLY_DEPARTURE: stay.earlyDepartureAt,
  }
  return { reason, at: times[reason] ?? null }
}

/**
 * D-240: who of the term will not be on a ride, each once with the first reason that applies to
 * its direction. Only a ride with a capacity has the list.
 */
export function absentFromRide(
  ride: { kind: TransportKind; capacity: number | null; departureAt: Date | null },
  stays: TermStay[],
  term: TermDays,
  today: Date,
): AbsentParticipant[] {
  if (ride.kind !== "SCHEDULED" || ride.capacity === null) return []
  const status = transportReportStatus(term.endsOn, today)
  const reasons = reasonsOfRide(ride.departureAt, term)
  return stays
    .filter((stay) => stay.status === status)
    .flatMap((stay) => {
      const absence = absenceOf(stay, reasons)
      if (!absence) return []
      const { applicationId, application } = stay
      const name = fullName(application.firstName, application.lastName)
      return [{ applicationId, name, phone: application.phone ?? null, ...absence }]
    })
    .sort(
      (a, b) =>
        absenceReasons.indexOf(a.reason) - absenceReasons.indexOf(b.reason) ||
        (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0) ||
        a.name.localeCompare(b.name, "cs") ||
        a.applicationId.localeCompare(b.applicationId),
    )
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

type TransportLabel = Pick<TransportOption, "kind" | "name">

export type TermTransportCandidate = {
  applicationId: string
  name: string
  status: ApplicationTermStatus
  transportId: string | null
  transport: TransportLabel | null
}

export type TermTransportCandidates = {
  endsOn: Date
  participants: TermTransportCandidate[]
}

export type TransportAssignmentOption = TransportLabel & {
  id: string
  capacity: number | null
}

export type TermTransportAssignmentPreview = { replacedCount: number; exceededBy: number }

export function isTransportAssignmentOpen(
  endsOn: Date,
  today: Date,
  participants: readonly { status: string }[],
): boolean {
  return (
    isEditWindowOpen(endsOn, today) && participants.every(({ status }) => status === "CONFIRMED")
  )
}

export function previewTransportAssignment(
  previousChoices: readonly (string | null)[],
  target: { id: string; capacity: number | null },
  taken: number,
): TermTransportAssignmentPreview {
  const changes = previousChoices.filter((choice) => choice !== target.id)
  return {
    replacedCount: changes.filter((choice) => choice !== null).length,
    exceededBy:
      changes.length > 0 ? capacityExceededBy(target.capacity, taken + changes.length) : 0,
  }
}

export type TermTransportParticipant = {
  applicationId: string
  name: string
  transportId: string | null
  isEditable: boolean
}

export type TermTransportParticipants = {
  isEditable: boolean
  participants: TermTransportParticipant[]
}

export type TransportParticipant = {
  applicationId: string
  name: string
  email: string
  phone: string | null
}

export type TransportParticipants = TermInfo &
  TransportReport & {
    /** Empty for own transport (the frontend translates it). */
    name: string
    kind: TransportKind
    /** Who chose the ride, counted like the card and `exceededBy`; 0 without a capacity. */
    taken: number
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

/** A ride must not leave after the last day of the term; the day itself is fine. */
export function isDepartureWithinTerm(departureAt: Date, termEndsOn: string): boolean {
  return departureDay(departureAt) <= termEndsOn
}

/** The largest value of the database column. */
export const MAX_CAPACITY = 2_147_483_647

export const isValidCapacity = (capacity: number | null | undefined): boolean =>
  capacity === null || capacity === undefined || (capacity > 0 && capacity <= MAX_CAPACITY)

/**
 * The one place that says whether a ride is over its capacity, for the card, the printed list and
 * every overview. The capacity is only informative, so this never blocks a choice.
 */
export function capacityExceededBy(capacity: number | null, taken: number): number {
  return capacity === null ? 0 : Math.max(0, taken - capacity)
}

/**
 * `capacityExceededBy` as the organizer is warned about it: a term that is over has nothing left to
 * solve, so Doprava and the card of the event overview stay quiet about it.
 */
export function exceededInTerm(
  capacity: number | null,
  taken: number,
  termEndsOn: Date,
  /** The calendar day in Prague at UTC midnight, see `todayInPrague`. */
  today: Date,
): number {
  return isEditWindowOpen(termEndsOn, today) ? capacityExceededBy(capacity, taken) : 0
}

/**
 * The rides over capacity as Doprava shows them, for the card of the event overview.
 * `termId` is the first term with such a ride: Doprava shows one term at a time.
 */
export function ridesOverCapacity({ terms }: EventTransport): {
  count: number
  termId: string | null
} {
  const exceeded = terms.flatMap(({ termId, transports }) =>
    transports.filter(({ exceededBy }) => exceededBy > 0).map(() => termId),
  )
  return { count: exceeded.length, termId: exceeded[0] ?? null }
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
  if (kind === "OWN") {
    return { name: "", departurePlace: null, departureAt: null, instructions, capacity: null }
  }
  const { name, departurePlace, departureAt, capacity = null } = input
  if (!name || !departurePlace || !departureAt) return null
  return { name, departurePlace, departureAt, instructions, capacity }
}
