import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { ApplicationReadiness } from "@/modules/applications/domain/public-event"
import { Injectable } from "@nestjs/common"

@Injectable()
export class EventSetupRepository {
  async findUnrecordedSetup(
    transaction: Transaction,
    eventId: string,
    organizationId: string,
  ): Promise<ApplicationReadiness | null> {
    const event = await prismaTransaction(transaction).event.findUnique({
      where: { id: eventId, organizationId, setupCompleted: false },
      select: {
        evaluationModePending: true,
        terms: {
          where: { cancelledAt: null },
          select: { _count: { select: { rooms: true } } },
        },
      },
    })
    if (!event) return null
    return {
      termCount: event.terms.length,
      termsWithoutRooms: event.terms.filter((term) => term._count.rooms === 0).length,
      evaluationModePending: event.evaluationModePending,
    }
  }

  async markCompleted(
    transaction: Transaction,
    eventId: string,
    organizationId: string,
  ): Promise<void> {
    await prismaTransaction(transaction).event.update({
      where: { id: eventId, organizationId },
      data: { setupCompleted: true },
    })
  }
}
