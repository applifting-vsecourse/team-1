import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { RegistrationLaunchState } from "@/modules/applications/domain/registration-launch"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { Injectable } from "@nestjs/common"

export type ScheduledRegistrationScope = {
  id?: string
  publicToken?: string
  organizationId?: { in: string[] }
  publishedInCatalog?: true
}

@Injectable()
export class RegistrationLaunchRepository {
  constructor(private readonly prisma: PrismaService) {}

  async dueEventIds(now: Date, scope: ScheduledRegistrationScope): Promise<string[]> {
    // Filter by the same readiness rules as canLaunchRegistration before taking event locks.
    const rows = await this.prisma.event.findMany({
      where: {
        ...scope,
        scheduledRegistrationAt: { lte: now },
        registrationLaunchedAt: null,
        evaluationModePending: false,
        terms: {
          some: { cancelledAt: null, startsOn: { gt: todayInPrague(now) } },
          none: { cancelledAt: null, rooms: { none: {} } },
        },
      },
      select: { id: true },
    })
    return rows.map(({ id }) => id)
  }

  async findState(
    tx: Transaction,
    id: string,
    dueBy?: Date,
  ): Promise<RegistrationLaunchState | null> {
    const row = await prismaTransaction(tx).event.findUnique({
      where: {
        id,
        ...(dueBy && { scheduledRegistrationAt: { lte: dueBy }, registrationLaunchedAt: null }),
      },
      select: {
        scheduledRegistrationAt: true,
        registrationLaunchedAt: true,
        evaluationModePending: true,
        terms: {
          where: { cancelledAt: null },
          select: { startsOn: true, endsOn: true, _count: { select: { rooms: true } } },
        },
      },
    })
    return (
      row && {
        ...row,
        terms: row.terms.map(({ startsOn, endsOn, _count }) => ({
          startsOn,
          endsOn,
          roomCount: _count.rooms,
        })),
      }
    )
  }

  async launch(tx: Transaction, id: string, now: Date): Promise<void> {
    await prismaTransaction(tx).event.update({
      where: { id },
      data: { registrationLaunchedAt: now, scheduledRegistrationAt: null, setupCompleted: true },
    })
  }

  async setSchedule(
    tx: Transaction,
    id: string,
    scheduledRegistrationAt: Date | null,
  ): Promise<void> {
    await prismaTransaction(tx).event.update({
      where: { id },
      data: { scheduledRegistrationAt },
    })
  }
}
