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

/** One term of an application, with the history of its status (what the fee needs of it). */
export type FeeTerm = {
  status: "TO_EVALUATE" | "CONFIRMED" | "WAITLISTED" | "CANCELLED" | "ARCHIVED"
  /** Start of the term, stored as a date at UTC midnight. */
  startsOn: Date
  history: { toStatus: FeeTerm["status"]; createdAt: Date }[]
}

/**
 * Whether the participant is paid for (D-323). Someone confirmed in any term counts, once however
 * many terms they have. Someone confirmed and later cancelled counts only when the last
 * cancellation fell on or after the first day of their first confirmed term: cancelling before the
 * start frees the fee, cancelling after it changes nothing.
 */
export function isFeeParticipant(terms: FeeTerm[]): boolean {
  if (terms.some((term) => term.status === "CONFIRMED" || term.status === "ARCHIVED")) return true

  const confirmed = terms.filter((term) =>
    term.history.some((change) => change.toStatus === "CONFIRMED"),
  )
  if (confirmed.length === 0) return false

  const firstStart = Math.min(...confirmed.map((term) => term.startsOn.getTime()))
  const lastCancellation = Math.max(
    ...confirmed.flatMap((term) =>
      term.history
        .filter((change) => change.toStatus === "CANCELLED")
        .map((change) => todayInPrague(change.createdAt).getTime()),
    ),
  )
  return lastCancellation >= firstStart
}

export function countFeeParticipants(applications: { terms: FeeTerm[] }[]): number {
  return applications.filter((application) => isFeeParticipant(application.terms)).length
}

export type EventFee = {
  participants: number
  pricePerParticipantCzk: number
  feeCzk: number
  /** The first event of an organization is free (D-322); price and modules stay visible. */
  isFree: boolean
  modules: FeeModuleLine[]
}

export function computeEventFee(input: {
  modules: EventModules
  participants: number
  isFirstEventOfOrganization: boolean
}): EventFee {
  const price = pricePerParticipantCzk(input.modules)
  return {
    participants: input.participants,
    pricePerParticipantCzk: price,
    feeCzk: input.isFirstEventOfOrganization ? 0 : input.participants * price,
    isFree: input.isFirstEventOfOrganization,
    modules: enabledFeeModules(input.modules),
  }
}

/** The first event an organization created, by `createdAt`; the id breaks a tie (D-322). */
export function firstEventId(events: { id: string; createdAt: Date }[]): string | null {
  const [first] = [...events].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
  )
  return first?.id ?? null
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

/** Groups events by organization (by name) and events by the start of their first term. */
export function groupAdminFees(
  events: (AdminFeeEvent & { organizationId: string; organizationName: string })[],
): AdminFees {
  const byOrganization = new Map<string, AdminFeeOrganization>()
  for (const { organizationId, organizationName, ...event } of events) {
    const group = byOrganization.get(organizationId) ?? {
      organizationId,
      name: organizationName,
      participants: 0,
      feeCzk: 0,
      events: [],
    }
    group.participants += event.participants
    group.feeCzk += event.feeCzk
    group.events.push(event)
    byOrganization.set(organizationId, group)
  }

  const organizations = [...byOrganization.values()]
    .map((group) => ({
      ...group,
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
    participants: organizations.reduce((sum, group) => sum + group.participants, 0),
    feeCzk: organizations.reduce((sum, group) => sum + group.feeCzk, 0),
    organizations,
  }
}
