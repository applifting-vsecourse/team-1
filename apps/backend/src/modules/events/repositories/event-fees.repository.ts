import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { FeeApplication } from "@/modules/applications/domain/event-fee"
import { EventModules } from "@/modules/events/domain/event-modules"
import { Injectable } from "@nestjs/common"

/** An event with what the fee needs of it, without its applications. */
export type FeeEventHead = {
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

// Only terms that reached a billable status can influence a fee, including its cancellation history.
const everConfirmed: Prisma.ApplicationTermWhereInput = {
  OR: [
    { status: { in: ["CONFIRMED", "ARCHIVED"] } },
    { statusChanges: { some: { toStatus: "CONFIRMED" } } },
    { statusChanges: { some: { fromStatus: { in: ["CONFIRMED", "ARCHIVED"] } } } },
  ],
}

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

  /** Per event, the terms of each application with the history of their status. */
  async findApplicationTerms(eventIds: string[]): Promise<Map<string, FeeApplication[]>> {
    if (eventIds.length === 0) return new Map()
    const applications = await this.prisma.application.findMany({
      where: { eventId: { in: eventIds }, terms: { some: everConfirmed } },
      select: {
        eventId: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        terms: {
          where: everConfirmed,
          select: {
            status: true,
            term: { select: { startsOn: true, cancelledAt: true } },
            statusChanges: { select: { fromStatus: true, toStatus: true, createdAt: true } },
          },
        },
      },
    })
    const byEvent = new Map<string, FeeApplication[]>()
    for (const application of applications) {
      const list = byEvent.get(application.eventId) ?? []
      list.push({
        firstName: application.firstName,
        lastName: application.lastName,
        birthDate: application.birthDate.toISOString().slice(0, 10),
        terms: application.terms.map((applicationTerm) => ({
          status: applicationTerm.status,
          startsOn: applicationTerm.term.startsOn,
          isTermCancelled: applicationTerm.term.cancelledAt !== null,
          history: applicationTerm.statusChanges,
        })),
      })
      byEvent.set(application.eventId, list)
    }
    return byEvent
  }
}
