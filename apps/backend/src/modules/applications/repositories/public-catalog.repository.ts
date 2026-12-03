import { PrismaService } from "@/core/prisma/prisma.service"
import {
  CatalogEvent,
  CatalogEventDetail,
  summarizeTerms,
} from "@/modules/applications/domain/public-catalog"
import { isOpenForTerms } from "@/modules/applications/domain/public-event"
import { termAcceptsSelection } from "@/modules/applications/domain/term-selection-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { isoDate } from "@/shared/utils/iso-date"
import { Injectable } from "@nestjs/common"

/** Catalog entries must be published by the organizer (US-122). */
const published = { publishedInCatalog: true }

const termsInclude = {
  where: { cancelledAt: null },
  orderBy: [{ startsOn: "asc" as const }, { endsOn: "asc" as const }, { id: "asc" as const }],
  select: {
    id: true,
    name: true,
    startsOn: true,
    endsOn: true,
    priceCzk: true,
    _count: { select: { rooms: true } },
  },
}

function hasWorkingApplicationForm(
  event: {
    evaluationModePending: boolean
    terms: { startsOn: Date; endsOn: Date; _count: { rooms: number } }[]
  },
  today: Date,
): boolean {
  return isOpenForTerms(
    event.terms.map(({ startsOn, endsOn, _count }) => ({
      startsOn,
      endsOn,
      roomCount: _count.rooms,
    })),
    event.evaluationModePending,
    today,
  )
}

/** Started terms are neither listed nor priced on public pages (D-271). */
function notStarted<T extends { startsOn: Date; endsOn: Date }>(terms: T[], today: Date): T[] {
  return terms.filter((term) => termAcceptsSelection(term, today, false))
}

@Injectable()
export class PublicCatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished(): Promise<CatalogEvent[]> {
    const events = await this.prisma.event.findMany({
      where: published,
      select: {
        publicToken: true,
        name: true,
        location: true,
        evaluationModePending: true,
        organization: { select: { id: true, name: true } },
        terms: termsInclude,
        photo: { select: { id: true } },
      },
    })

    const today = todayInPrague(new Date())
    return events
      .filter((event) => hasWorkingApplicationForm(event, today))
      .map((event) => ({ ...event, terms: notStarted(event.terms, today) }))
      .map((event) => ({
        publicToken: event.publicToken,
        name: event.name,
        organizationId: event.organization.id,
        organizationName: event.organization.name,
        location: event.location,
        terms: event.terms.map((term) => ({
          name: term.name,
          startsOn: isoDate(term.startsOn),
          endsOn: isoDate(term.endsOn),
        })),
        ...summarizeTerms(event.terms),
        hasPhoto: event.photo !== null,
        isOpenForApplications: true,
      }))
      .sort(
        (a, b) =>
          (a.terms[0]?.startsOn ?? "9999").localeCompare(b.terms[0]?.startsOn ?? "9999") ||
          a.name.localeCompare(b.name, "cs"),
      )
  }

  /**
   * The page of an event at its permanent address (US-22): any event whose application link
   * works, published in the catalog or not. Anything else is `null`.
   */
  async findAccessible(publicToken: string): Promise<CatalogEventDetail | null> {
    const event = await this.prisma.event.findUnique({
      where: { publicToken },
      select: {
        publicToken: true,
        evaluationModePending: true,
        name: true,
        description: true,
        location: true,
        contactEmail: true,
        contactPhone: true,
        organization: { select: { name: true } },
        photo: { select: { id: true } },
        terms: termsInclude,
      },
    })
    if (!event) return null
    const today = todayInPrague(new Date())
    if (!hasWorkingApplicationForm(event, today)) return null

    return {
      publicToken: event.publicToken,
      name: event.name,
      organizationName: event.organization.name,
      description: event.description,
      location: event.location,
      contactEmail: event.contactEmail,
      contactPhone: event.contactPhone,
      terms: notStarted(event.terms, today).map((term) => ({
        id: term.id,
        name: term.name,
        startsOn: isoDate(term.startsOn),
        endsOn: isoDate(term.endsOn),
        priceCzk: term.priceCzk,
      })),
      hasPhoto: event.photo !== null,
    }
  }

  /** The photo of an event with a working application link, same gate as the page. */
  async findAccessiblePhoto(
    publicToken: string,
  ): Promise<{ contentType: string; data: Uint8Array; updatedAt: Date } | null> {
    const event = await this.prisma.event.findUnique({
      where: { publicToken },
      select: {
        evaluationModePending: true,
        photo: { select: { contentType: true, data: true, updatedAt: true } },
        terms: termsInclude,
      },
    })
    if (!event?.photo) return null
    if (!hasWorkingApplicationForm(event, todayInPrague(new Date()))) return null
    return event.photo
  }
}
