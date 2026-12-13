import { PrismaService } from "@/core/prisma/prisma.service"
import { FeeApplication } from "@/modules/applications/domain/event-fee"
import { EventModules } from "@/modules/events/domain/event-modules"
import { Injectable } from "@nestjs/common"

/** An event with what the fee needs of it, without its applications. */
export type FeeEventHead = {
  id: string
  name: string
  organizationId: string
  organizationName: string
  createdAt: Date
  modules: EventModules
  /** Start of the first term the event still offers; `null` without any. */
  firstTermStartsOn: Date | null
  /**
   * Start of the first term the event ever had, cancelled ones included. A cancelled term keeps
   * the fee of those who were confirmed on it, so an event that has only such terms stays listed.
   */
  firstCancelledTermStartsOn: Date | null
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
        organization: { select: { name: true } },
        terms: { select: { startsOn: true, cancelledAt: true }, orderBy: { startsOn: "asc" } },
      },
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      organizationId: row.organizationId,
      organizationName: row.organization.name,
      createdAt: row.createdAt,
      modules: {
        payments: row.paymentsEnabled,
        documentsLogistics: row.documentsLogisticsEnabled,
        economics: row.economicsEnabled,
      },
      firstTermStartsOn: row.terms.find((term) => !term.cancelledAt)?.startsOn ?? null,
      firstCancelledTermStartsOn: row.terms.find((term) => term.cancelledAt)?.startsOn ?? null,
    }))
  }

  /** Per event, the terms of each application with the history of their status. */
  async findApplicationTerms(eventIds: string[]): Promise<Map<string, FeeApplication[]>> {
    const applications = await this.prisma.application.findMany({
      where: { eventId: { in: eventIds } },
      select: {
        eventId: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        terms: {
          select: {
            status: true,
            term: { select: { startsOn: true } },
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
          history: applicationTerm.statusChanges,
        })),
      })
      byEvent.set(application.eventId, list)
    }
    return byEvent
  }
}
