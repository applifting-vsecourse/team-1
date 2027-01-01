import { PrismaService } from "@/core/prisma/prisma.service"
import {
  CatalogEventDetail,
  CatalogPhoto,
  offeredTerms,
  PublishedCatalogEvent,
  summarizeTerms,
} from "@/modules/applications/domain/public-catalog"
import { isOpenForTerms } from "@/modules/applications/domain/public-event"
import type { RegistrationLaunch } from "@/modules/applications/domain/registration-launch"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { isoDate } from "@/shared/utils/iso-date"
import { Injectable } from "@nestjs/common"

/** Catalog entries must be published by the organizer (US-122). */
const launched = { registrationLaunchedAt: { not: null } }
const published = { publishedInCatalog: true, ...launched }

const registrationSelect = {
  registrationLaunchedAt: true,
  scheduledRegistrationAt: true,
  registrationScheduleChanged: true,
}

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

@Injectable()
export class PublicCatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished(): Promise<PublishedCatalogEvent[]> {
    const events = await this.prisma.event.findMany({
      where: published,
      select: {
        publicToken: true,
        registrationPausedAt: true,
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
      .map((event) => ({ ...event, terms: offeredTerms(event.terms, today) }))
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
        registrationPaused: event.registrationPausedAt !== null,
      }))
      .sort(
        (a, b) =>
          (a.terms[0]?.startsOn ?? "9999").localeCompare(b.terms[0]?.startsOn ?? "9999") ||
          a.name.localeCompare(b.name, "cs"),
      )
  }

  async findDetailByToken(publicToken: string): Promise<CatalogEventDetail | null> {
    const event = await this.prisma.event.findUnique({
      where: { publicToken },
      select: {
        ...registrationSelect,
        publicToken: true,
        evaluationModePending: true,
        name: true,
        description: true,
        location: true,
        contactEmail: true,
        contactPhone: true,
        registrationPausedAt: true,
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
      registrationLaunchedAt: event.registrationLaunchedAt,
      scheduledRegistrationAt: event.scheduledRegistrationAt,
      registrationScheduleChanged: event.registrationScheduleChanged,
      name: event.name,
      organizationName: event.organization.name,
      description: event.description,
      location: event.location,
      contactEmail: event.contactEmail,
      contactPhone: event.contactPhone,
      registrationPaused: event.registrationPausedAt !== null,
      terms: offeredTerms(event.terms, today).map((term) => ({
        id: term.id,
        name: term.name,
        startsOn: isoDate(term.startsOn),
        endsOn: isoDate(term.endsOn),
        priceCzk: term.priceCzk,
      })),
      hasPhoto: event.photo !== null,
    }
  }

  async findPhotoByToken(
    publicToken: string,
  ): Promise<(RegistrationLaunch & { photo: CatalogPhoto }) | null> {
    const event = await this.prisma.event.findUnique({
      where: { publicToken },
      select: {
        ...registrationSelect,
        evaluationModePending: true,
        photo: { select: { contentType: true, data: true, updatedAt: true } },
        terms: termsInclude,
      },
    })
    if (!event?.photo) return null
    if (!hasWorkingApplicationForm(event, todayInPrague(new Date()))) return null
    return {
      registrationLaunchedAt: event.registrationLaunchedAt,
      scheduledRegistrationAt: event.scheduledRegistrationAt,
      registrationScheduleChanged: event.registrationScheduleChanged,
      photo: event.photo,
    }
  }
}
