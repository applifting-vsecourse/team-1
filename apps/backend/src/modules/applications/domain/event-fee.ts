import { identityKey } from "@/modules/applications/domain/duplicate-application"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { EVENT_MODULES, EventModule, EventModules } from "@/modules/events/domain/event-modules"

/** Prices per participant in whole CZK, without VAT (D-321). Fixed in code, not set in the app. */
export const MODULE_PRICES_CZK = {
  base: 30,
  payments: 15,
  documentsLogistics: 15,
  economics: 20,
} as const satisfies Record<"base" | EventModule, number>

export type FeeModuleKey = keyof typeof MODULE_PRICES_CZK

export type FeeModuleLine = { module: FeeModuleKey; priceCzk: number }

/** The base is always on; a paid module counts only while the event has it turned on. */
export function enabledFeeModules(modules: EventModules): FeeModuleLine[] {
  return [
    { module: "base", priceCzk: MODULE_PRICES_CZK.base },
    ...EVENT_MODULES.filter((module) => modules[module]).map((module) => ({
      module,
      priceCzk: MODULE_PRICES_CZK[module],
    })),
  ]
}

export function pricePerParticipantCzk(modules: EventModules): number {
  return enabledFeeModules(modules).reduce((sum, line) => sum + line.priceCzk, 0)
}

type FeeStatus = "TO_EVALUATE" | "CONFIRMED" | "WAITLISTED" | "CANCELLED" | "ARCHIVED"

/** One term of an application, with the history of its status (what the fee needs of it). */
export type FeeTerm = {
  status: FeeStatus
  /** Start of the term, stored as a date at UTC midnight. */
  startsOn: Date
  /** The organizer cancelled the term itself; those who were on it keep their fee (D-323). */
  isTermCancelled: boolean
  history: { fromStatus: FeeStatus; toStatus: FeeStatus; createdAt: Date }[]
}

/** An application as the fee reads it: who it is for and its terms. */
export type FeeApplication = {
  firstName: string
  lastName: string
  /** `YYYY-MM-DD` */
  birthDate: string
  terms: FeeTerm[]
}

const isPaidStatus = (status: FeeStatus) => status === "CONFIRMED" || status === "ARCHIVED"

const cancellationsFromPaid = (term: FeeTerm) =>
  term.history.filter(
    (change) => change.toStatus === "CANCELLED" && isPaidStatus(change.fromStatus),
  )

/**
 * Whether the term was ever confirmed for the participant. Automatic evaluation confirms on
 * arrival, so no change leads into CONFIRMED; leaving a confirmed state proves it as well.
 */
export const wasConfirmed = (term: FeeTerm): boolean =>
  isPaidStatus(term.status) ||
  term.history.some((change) => change.toStatus === "CONFIRMED" || isPaidStatus(change.fromStatus))

/**
 * Whether the participant is paid for (D-323). Someone confirmed in any term counts, once however
 * many terms they have. Someone confirmed and later cancelled counts only when the last
 * cancellation of a confirmed term fell on or after the first day of their first confirmed term:
 * cancelling before the start frees the fee, cancelling after it changes nothing.
 *
 * Only a cancellation out of a confirmed (or archived) term counts: a substitute who is cancelled
 * at the start was not on the event, even when they were confirmed once. Both evaluation modes
 * give the same answer for the same course: see `wasConfirmed`.
 */
export function isFeeParticipant(terms: FeeTerm[]): boolean {
  if (terms.some((term) => isPaidStatus(term.status))) return true

  const confirmed = terms.filter(wasConfirmed)
  const cancelled = confirmed.flatMap((term) =>
    cancellationsFromPaid(term).map((change) => todayInPrague(change.createdAt).getTime()),
  )
  if (cancelled.length === 0) return false

  const firstStart = Math.min(...confirmed.map((term) => term.startsOn.getTime()))
  return Math.max(...cancelled) >= firstStart
}

/**
 * Whether anyone's fee on this term is still due: confirmed or archived people stay, those
 * cancelled out of it count from the term's first day on (the per-term form of D-323).
 */
function termBillsFee(term: FeeTerm): boolean {
  return (
    isPaidStatus(term.status) ||
    cancellationsFromPaid(term).some(
      (change) => todayInPrague(change.createdAt).getTime() >= term.startsOn.getTime(),
    )
  )
}

/**
 * Start of the first term the organizer cancelled but that still carries a fee; null without.
 * A term that holds a fee itself decides (`termBillsFee`). Only when none does, a participant who
 * counts solely through the cancellation rule of `isFeeParticipant` bills the cancelled terms they
 * were confirmed on, so the period never disagrees with the participant count.
 */
export function firstBilledCancelledTermStart(applications: FeeApplication[]): Date | null {
  const people = new Map<string, FeeTerm[]>()
  for (const application of applications) {
    const key = identityKey(application)
    people.set(key, [...(people.get(key) ?? []), ...application.terms])
  }
  const cancelled = [...people.values()].map((terms) => ({
    terms,
    cancelledTerms: terms.filter((term) => term.isTermCancelled),
  }))
  const earliest = (terms: FeeTerm[]) =>
    terms.length ? new Date(Math.min(...terms.map((term) => term.startsOn.getTime()))) : null

  const holding = earliest(cancelled.flatMap((p) => p.cancelledTerms.filter(termBillsFee)))
  if (holding) return holding

  return earliest(
    cancelled.flatMap(({ terms, cancelledTerms }) =>
      !terms.some((term) => isPaidStatus(term.status)) && isFeeParticipant(terms)
        ? cancelledTerms.filter(wasConfirmed)
        : [],
    ),
  )
}

/**
 * Participants to pay for. One person who applied several times to the event (D-045 lets them
 * apply to different terms separately) counts once, if any of their applications counts.
 */
export function countFeeParticipants(applications: FeeApplication[]): number {
  const people = new Map<string, FeeTerm[]>()
  for (const application of applications) {
    const key = identityKey(application)
    people.set(key, [...(people.get(key) ?? []), ...application.terms])
  }
  return [...people.values()].filter((terms) => isFeeParticipant(terms)).length
}

export type EventFee = {
  participants: number
  pricePerParticipantCzk: number
  feeCzk: number
  /** Eligible organizations get their first event free (D-365). Price and modules stay visible. */
  isFree: boolean
  modules: FeeModuleLine[]
}

export type FeeSnapshot = {
  feeParticipants: number | null
  feePricePerParticipantCzk: number | null
  feeBaseCzk: number | null
}

/** Even a zero-value invoice freezes the fee and the participant count. */
export function applyFeeSnapshot(fee: EventFee, snapshot: FeeSnapshot): EventFee {
  const { feeParticipants, feePricePerParticipantCzk, feeBaseCzk } = snapshot
  if (feeBaseCzk == null || feeParticipants == null || feePricePerParticipantCzk == null) return fee
  return {
    ...fee,
    isFree: false,
    participants: feeParticipants,
    pricePerParticipantCzk: feePricePerParticipantCzk,
    feeCzk: feeBaseCzk,
  }
}

export function computeEventFee(input: {
  modules: EventModules
  participants: number
  isFree: boolean
}): EventFee {
  const price = pricePerParticipantCzk(input.modules)
  return {
    participants: input.participants,
    pricePerParticipantCzk: price,
    feeCzk: input.isFree ? 0 : input.participants * price,
    isFree: input.isFree,
    modules: enabledFeeModules(input.modules),
  }
}

export function qualifiesForFreeEvent(organizationCreatedAt: Date, rollout: string): boolean {
  return organizationCreatedAt.getTime() >= Date.parse(rollout)
}

export type OrganizationEvents = {
  createdAt: Date
  events: { id: string; createdAt: Date; feeBaseCzk?: number | null }[]
}

export function isNextEventFree(organization: OrganizationEvents, rollout: string): boolean {
  return organization.events.length === 0 && qualifiesForFreeEvent(organization.createdAt, rollout)
}

/** The offer follows the oldest remaining event, with the id breaking ties (D-349, D-365). */
export function freeEventId(
  { createdAt, events }: OrganizationEvents,
  rollout: string,
): string | null {
  if (!qualifiesForFreeEvent(createdAt, rollout)) return null
  const [first] = [...events].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
  )
  // Transferring the offer must not change an issued invoice or unlock its modules.
  return first?.feeBaseCzk != null ? null : (first?.id ?? null)
}

export type AdminFeeEvent = EventFee & {
  eventId: string
  name: string
  /** ISO date of the first term the event still offers. */
  firstTermStartsOn: string
}

export type AdminFeeOrganization = {
  organizationId: string
  name: string
  participants: number
  feeCzk: number
  events: AdminFeeEvent[]
}

export type AdminFees = {
  organizationCount: number
  eventCount: number
  freeEventCount: number
  participants: number
  feeCzk: number
  organizations: AdminFeeOrganization[]
}

type FeeTotals = Pick<EventFee, "participants" | "feeCzk">

/** Adds the billable participant counts and fees already calculated for each event. */
export function sumEventFees(events: readonly FeeTotals[]): FeeTotals {
  const totals = { participants: 0, feeCzk: 0 }
  for (const event of events) {
    totals.participants += event.participants
    totals.feeCzk += event.feeCzk
  }
  return totals
}

/** Groups events by organization (by name) and events by the start of their first term. */
export function groupAdminFees(
  events: (AdminFeeEvent & { organizationId: string; organizationName: string })[],
): AdminFees {
  const byOrganization = new Map<string, Omit<AdminFeeOrganization, keyof FeeTotals>>()
  for (const { organizationId, organizationName, ...event } of events) {
    const group = byOrganization.get(organizationId) ?? {
      organizationId,
      name: organizationName,
      events: [],
    }
    group.events.push(event)
    byOrganization.set(organizationId, group)
  }

  const organizations = [...byOrganization.values()]
    .map((group) => ({
      ...group,
      ...sumEventFees(group.events),
      events: [...group.events].sort(
        (a, b) =>
          a.firstTermStartsOn.localeCompare(b.firstTermStartsOn) || a.name.localeCompare(b.name),
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return {
    organizationCount: organizations.length,
    eventCount: events.length,
    freeEventCount: events.filter((event) => event.isFree).length,
    ...sumEventFees(events),
    organizations,
  }
}
