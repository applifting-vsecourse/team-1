import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { FeeApplication, FeeSnapshot, FeeTerm } from "@/modules/applications/domain/event-fee"
import { EventModules } from "@/modules/events/domain/event-modules"
import { Injectable } from "@nestjs/common"

/** An event with what the fee needs of it, without its applications. */
export type FeeEventHead = FeeSnapshot & {
  id: string
  name: string
  organizationId: string
  organizationName: string
  organizationCreatedAt: Date
  createdAt: Date
  modules: EventModules
  /** Start of the first term the event still offers; `null` without any. */
  firstTermStartsOn: Date | null
  /** Whether the organizer cancelled any term; only then is the fee of those terms still to weigh. */
  hasCancelledTerm: boolean
}

type ApplicationTermFacts = {
  id: string
  eventId: string
  terms: FeeTerm[]
}

// Mirror wasConfirmed before loading the full history needed to date cancellations.
const confirmedTerm = {
  OR: [
    { status: { in: ["CONFIRMED", "ARCHIVED"] } },
    {
      statusChanges: {
        some: {
          OR: [{ toStatus: "CONFIRMED" }, { fromStatus: { in: ["CONFIRMED", "ARCHIVED"] } }],
        },
      },
    },
  ],
} satisfies Prisma.ApplicationTermWhereInput

type ApplicationIdentity = Omit<FeeApplication, "terms">

@Injectable()
export class EventFeesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Events of one organization, or of all when none is given. */
  async findHeads(organizationId?: string): Promise<FeeEventHead[]> {
    const rows = await this.prisma.event.findMany({
      where: organizationId ? { organizationId } : undefined,
      select: {
        id: true,
        name: true,
        organizationId: true,
        createdAt: true,
        feeBaseCzk: true,
        feeParticipants: true,
        feePricePerParticipantCzk: true,
        paymentsEnabled: true,
        documentsLogisticsEnabled: true,
        economicsEnabled: true,
        organization: { select: { name: true, createdAt: true } },
        terms: { select: { startsOn: true, cancelledAt: true }, orderBy: { startsOn: "asc" } },
      },
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      organizationId: row.organizationId,
      organizationName: row.organization.name,
      feeBaseCzk: row.feeBaseCzk,
      feeParticipants: row.feeParticipants,
      feePricePerParticipantCzk: row.feePricePerParticipantCzk,
      organizationCreatedAt: row.organization.createdAt,
      createdAt: row.createdAt,
      modules: {
        payments: row.paymentsEnabled,
        documentsLogistics: row.documentsLogisticsEnabled,
        economics: row.economicsEnabled,
      },
      firstTermStartsOn: row.terms.find((term) => !term.cancelledAt)?.startsOn ?? null,
      hasCancelledTerm: row.terms.some((term) => term.cancelledAt),
    }))
  }

  async findOrganizationId(eventId: string): Promise<string | null> {
    const row = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { organizationId: true },
    })
    return row?.organizationId ?? null
  }

  async findApplicationTermFacts(eventIds: string[]): Promise<ApplicationTermFacts[]> {
    if (eventIds.length === 0) return []
    const applications = await this.prisma.application.findMany({
      where: { eventId: { in: eventIds }, terms: { some: confirmedTerm } },
      select: {
        id: true,
        eventId: true,
        terms: {
          where: confirmedTerm,
          select: {
            status: true,
            term: { select: { startsOn: true, cancelledAt: true } },
            statusChanges: { select: { fromStatus: true, toStatus: true, createdAt: true } },
          },
        },
      },
    })
    return applications.map(({ terms, ...application }) => ({
      ...application,
      terms: terms.map(({ status, term, statusChanges }) => ({
        status,
        startsOn: term.startsOn,
        isTermCancelled: term.cancelledAt !== null,
        history: statusChanges,
      })),
    }))
  }

  async findApplicationIdentities(ids: string[]): Promise<Map<string, ApplicationIdentity>> {
    if (ids.length === 0) return new Map()
    const rows = await this.prisma.application.findMany({
      where: { id: { in: ids } },
      select: { id: true, firstName: true, lastName: true, birthDate: true },
    })
    return new Map(
      rows.map(({ id, birthDate, ...name }) => [
        id,
        { ...name, birthDate: birthDate.toISOString().slice(0, 10) },
      ]),
    )
  }
}
