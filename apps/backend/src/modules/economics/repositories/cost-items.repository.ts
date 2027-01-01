import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { COUNTED_PARTICIPATION_STATUSES } from "@/modules/applications/domain/evaluation"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { CostItem, CostItemInput } from "@/modules/economics/domain/cost-item"
import { EstimateTerm } from "@/modules/economics/domain/estimate"
import { EventResultTerm } from "@/modules/economics/domain/event-result"
import { Injectable } from "@nestjs/common"

const select = {
  id: true,
  categoryId: true,
  name: true,
  calculation: true,
  amount: true,
  quantity: true,
  closedAt: true,
} satisfies Prisma.CostItemSelect

/** Applications in a term that count (D-215): one per term, over all terms of the event. */
export const countParticipations = (
  client: Prisma.TransactionClient,
  eventId: string,
  organizationId: string,
): Promise<number> =>
  client.applicationTerm.count({
    where: {
      organizationId,
      status: { in: [...COUNTED_PARTICIPATION_STATUSES] },
      application: { eventId },
    },
  })

@Injectable()
export class CostItemsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEvent(eventId: string, organizationId: string, tx?: Transaction): Promise<CostItem[]> {
    const client = tx ? prismaTransaction(tx) : this.prisma
    return client.costItem.findMany({
      where: { eventId, organizationId },
      select,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
  }

  async findTermPayments(eventId: string, organizationId: string): Promise<EventResultTerm[]> {
    const rows = await this.prisma.applicationTerm.findMany({
      where: { organizationId, application: { eventId, organizationId } },
      select: {
        status: true,
        priceCzk: true,
        payments: {
          where: { organizationId, cancelledAt: null },
          select: { amountCzk: true },
        },
        cancellationFee: { select: { amount: true } },
      },
    })
    return rows.map(({ cancellationFee, ...term }) => ({
      ...term,
      retainedCzk: cancellationFee?.amount ?? 0,
    }))
  }

  /** Prices and rooms of the terms that are not cancelled, for the estimate (D-216). */
  findEstimateTerms(eventId: string, organizationId: string): Promise<EstimateTerm[]> {
    return this.prisma.term.findMany({
      where: { eventId, organizationId, cancelledAt: null },
      select: { priceCzk: true, rooms: { select: ROOM_CAPACITY_SELECT } },
    })
  }

  /** Holds the category until the transaction ends, so it cannot be removed in between. */
  async holdCategory(
    categoryId: string,
    eventId: string,
    organizationId: string,
    tx: Transaction,
  ): Promise<boolean> {
    const rows = await prismaTransaction(tx).$queryRaw<unknown[]>`
      SELECT id FROM cost_category WHERE id = ${categoryId} AND "eventId" = ${eventId} AND "organizationId" = ${organizationId} FOR KEY SHARE`
    return rows.length > 0
  }

  insert(
    eventId: string,
    organizationId: string,
    item: CostItemInput,
    tx: Transaction,
  ): Promise<{ id: string }> {
    return prismaTransaction(tx).costItem.create({
      data: { ...item, eventId, organizationId },
      select: { id: true },
    })
  }

  async update(
    id: string,
    eventId: string,
    organizationId: string,
    item: CostItemInput,
    tx: Transaction,
  ): Promise<void> {
    await prismaTransaction(tx).costItem.updateMany({
      where: { id, eventId, organizationId },
      data: item,
    })
  }

  findForDeletion(
    tx: Transaction,
    id: string,
    eventId: string,
    organizationId: string,
  ): Promise<{
    closedAt: Date | null
    expenses: { amount: number; fromReserve: boolean }[]
  } | null> {
    return prismaTransaction(tx).costItem.findFirst({
      where: { id, eventId, organizationId },
      select: {
        closedAt: true,
        expenses: {
          where: { eventId, organizationId },
          select: { amount: true, fromReserve: true },
        },
      },
    })
  }

  async delete(
    tx: Transaction,
    id: string,
    eventId: string,
    organizationId: string,
  ): Promise<void> {
    const client = prismaTransaction(tx)
    // The foreign key is NoAction, so the expenses go first.
    await client.expense.deleteMany({ where: { costItemId: id, eventId, organizationId } })
    await client.costItem.delete({ where: { id, eventId, organizationId } })
  }

  async setClosed(
    tx: Transaction,
    id: string,
    eventId: string,
    organizationId: string,
    closedAt: Date | null,
  ): Promise<void> {
    await prismaTransaction(tx).costItem.update({
      where: { id, eventId, organizationId },
      data: { closedAt },
    })
  }
}
