import { PublicTerm } from "@/modules/applications/domain/public-event"
import { termAcceptsSelection } from "@/modules/applications/domain/term-selection-window"
import type { RegistrationLaunch } from "./registration-launch"

/** One card of the catalog: only what the Figma card shows (US-123). */
export type CatalogEvent = {
  /** The same token as in the application link `/apply/<publicToken>`. */
  publicToken: string
  name: string
  organizationId: string
  organizationName: string
  location: string | null
  /** ISO dates of every term, by start date (a card lists each term's dates). */
  terms: { name: string | null; startsOn: string; endsOn: string }[]
  termCount: number
  /** Lowest term price, whole CZK; null while the event has no term. */
  fromPriceCzk: number | null
  /** The form accepts submissions. A paused event stays listed with its link intact. */
  isOpenForApplications: boolean
  /** The photo of the event page can be loaded from the photo endpoint (the card shows it). */
  hasPhoto: boolean
}

export type PublishedCatalogEvent = Omit<CatalogEvent, "isOpenForApplications"> & {
  registrationPaused: boolean
}

/** Published events with a working form remain listed while submissions are paused. */
export function toCatalogEvent({
  registrationPaused,
  ...event
}: PublishedCatalogEvent): CatalogEvent {
  return { ...event, isOpenForApplications: !registrationPaused }
}

export type CatalogOrganization = { id: string; name: string }

export type Catalog = {
  organizations: CatalogOrganization[]
  events: CatalogEvent[]
}

export type CatalogPhoto = { contentType: string; data: Uint8Array; updatedAt: Date }

/** The shared event page at its permanent address (US-22); also opened from the catalog. */
export type CatalogEventDetail = RegistrationLaunch & {
  registrationPaused: boolean
  publicToken: string
  name: string
  organizationName: string
  description: string | null
  location: string | null
  contactEmail: string | null
  contactPhone: string | null
  terms: PublicTerm[]
  hasPhoto: boolean
}

/** Started terms are neither listed nor priced on public pages (D-271). */
export function offeredTerms<T extends { startsOn: Date; endsOn: Date }>(
  terms: T[],
  today: Date,
): T[] {
  return terms.filter((term) => termAcceptsSelection(term, today, false))
}

/** Number of terms and the lowest price over them, as the card summarizes the event. */
export function summarizeTerms(terms: { priceCzk: number }[]): {
  termCount: number
  fromPriceCzk: number | null
} {
  return {
    termCount: terms.length,
    fromPriceCzk: terms.length === 0 ? null : Math.min(...terms.map((term) => term.priceCzk)),
  }
}

/** Organizations that have at least one of the listed events, in name order. */
export function organizationsOf(events: CatalogEvent[]): CatalogOrganization[] {
  const byId = new Map<string, CatalogOrganization>()
  for (const event of events) {
    byId.set(event.organizationId, { id: event.organizationId, name: event.organizationName })
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "cs"))
}
