import { formatDateRange, formatMonthRange } from "@/lib/date"
import { isAwaitingLaunch } from "@/lib/public-registration"

import type { Catalog, CatalogEvent, CatalogEventDetail } from "@/features/catalog/api/catalog"

export function canApply(event: CatalogEventDetail): boolean {
  return !event.registrationPaused && !isAwaitingLaunch(event)
}

/** The events of the chosen organization; without one, all of them. */
export function eventsOf(catalog: Catalog, organizationId: string | undefined): CatalogEvent[] {
  return organizationId
    ? catalog.events.filter((event) => event.organizationId === organizationId)
    : catalog.events
}

/** An organization that is not in the catalog (an old link) shows all events. */
export function knownOrganizationId(
  catalog: Catalog,
  organizationId: string | undefined,
): string | undefined {
  return catalog.organizations.some((organization) => organization.id === organizationId)
    ? organizationId
    : undefined
}

/**
 * The dates line of a card: the date range of a single term, otherwise the number of terms and
 * the months they span. `null` when the event has no term.
 */
export function eventDatesSummary(
  event: Pick<CatalogEvent, "terms">,
  countLabel: (count: number, months: string) => string,
): string | null {
  const terms = event.terms
  const first = terms[0]
  if (!first) return null
  if (terms.length === 1) {
    return formatDateRange(first.startsOn, first.endsOn, { shouldShowYear: true })
  }
  const lastEnd = terms.reduce(
    (latest, term) => (term.endsOn > latest ? term.endsOn : latest),
    first.endsOn,
  )
  return countLabel(terms.length, formatMonthRange(first.startsOn, lastEnd))
}

/** The lowest price of the terms of an event page — a single term has just its price. */
export function lowestPrice(terms: readonly { priceCzk: number }[]): number | null {
  return terms.length === 0 ? null : Math.min(...terms.map((term) => term.priceCzk))
}

export type OrganizationEvents = Catalog["organizations"][number] & { events: CatalogEvent[] }

/** The events under their organizations, in the order of the organizations; empty ones are left out. */
export function groupByOrganization(
  organizations: Catalog["organizations"],
  events: CatalogEvent[],
): OrganizationEvents[] {
  return organizations
    .map((organization) => ({
      ...organization,
      events: events.filter((event) => event.organizationId === organization.id),
    }))
    .filter((organization) => organization.events.length > 0)
}

export function eventCountsByOrganization(events: CatalogEvent[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const event of events) {
    counts.set(event.organizationId, (counts.get(event.organizationId) ?? 0) + 1)
  }
  return counts
}
