import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { RegistrationLaunchState } from "@/modules/applications/domain/registration-launch"
import { Injectable } from "@nestjs/common"

export type ScheduledRegistrationScope = {
  id?: string
  publicToken?: string
  organizationId?: { in: string[] }
  publishedInCatalog?: true
}

const launchStateSelect = {
  registrationScheduleChanged: true,
  scheduledRegistrationAt: true,
  registrationLaunchedAt: true,
  evaluationModePending: true,
  terms: {
    where: { cancelledAt: null },
    select: { startsOn: true, endsOn: true, _count: { select: { rooms: true } } },
  },
} satisfies Prisma.EventSelect

function toLaunchState({
  terms,
  ...state
}: Prisma.EventGetPayload<{ select: typeof launchStateSelect }>): RegistrationLaunchState {
  return {
    ...state,
    terms: terms.map(({ startsOn, endsOn, _count }) => ({
      startsOn,
      endsOn,
      roomCount: _count.rooms,
    })),
  }
}

@Injectable()
export class RegistrationLaunchRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findDueStates(
    now: Date,
    scope: ScheduledRegistrationScope,
  ): Promise<{ id: string; state: RegistrationLaunchState }[]> {
    const rows = await this.prisma.event.findMany({
      where: { ...scope, scheduledRegistrationAt: { lte: now }, registrationLaunchedAt: null },
      select: { id: true, ...launchStateSelect },
    })
    return rows.map(({ id, ...row }) => ({ id, state: toLaunchState(row) }))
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
      select: launchStateSelect,
    })
    return row && toLaunchState(row)
  }

  async launch(tx: Transaction, id: string, now: Date): Promise<void> {
    await prismaTransaction(tx).event.update({
      where: { id },
      data: {
        registrationLaunchedAt: now,
        scheduledRegistrationAt: null,
        registrationScheduleChanged: false,
        setupCompleted: true,
      },
    })
  }

  async setSchedule(
    tx: Transaction,
    id: string,
    scheduledRegistrationAt: Date | null,
    registrationScheduleChanged: boolean,
  ): Promise<void> {
    await prismaTransaction(tx).event.update({
      where: { id },
      data: { scheduledRegistrationAt, registrationScheduleChanged },
    })
  }
}
