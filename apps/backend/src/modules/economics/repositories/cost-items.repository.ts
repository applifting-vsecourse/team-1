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

/** One write at a time per event, so two of them cannot pass the same check. */
export const lockedByEvent = <T>(
  prisma: PrismaService,
  eventId: string,
  write: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> =>
  prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM event WHERE id = ${eventId} FOR UPDATE`
    return write(tx)
  })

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

  /**
   * Deletes the item together with its expenses (D-285), in one transaction, but only while they
   * are still the ones the organizer confirmed.
   *
   * @returns "MISSING" when the event has no such item, "CLOSED" when it is closed (it has to
   * be reopened first), the current count and total when the expenses are not what was confirmed.
   * A new expense takes the same lock, so none can arrive in between.
   */
  delete(
    id: string,
    eventId: string,
    organizationId: string,
    confirmed: { count: number; total: number },
  ): Promise<"DELETED" | "MISSING" | "CLOSED" | { count: number; total: number }> {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      const item = await tx.costItem.findFirst({
        where: { id, eventId, organizationId },
        select: { closedAt: true },
      })
      if (!item) return "MISSING"
      if (item.closedAt) return "CLOSED"
      const where = { costItemId: id, eventId, organizationId }
      const { _count, _sum } = await tx.expense.aggregate({
        where,
        _count: true,
        _sum: { amount: true },
      })
      const current = { count: _count, total: _sum.amount ?? 0 }
      if (current.count !== confirmed.count || current.total !== confirmed.total) return current
      // The foreign key is NoAction, so the expenses go first.
      await tx.expense.deleteMany({ where })
      await tx.costItem.deleteMany({ where: { id, eventId, organizationId } })
      return "DELETED"
    })
  }

  /**
   * Closes the item, or reopens it; doing it twice changes nothing. Takes the lock of the
   * expenses, so none is recorded while the item is being closed.
   *
   * @returns false when the event has no such item.
   */
  setClosed(
    id: string,
    eventId: string,
    organizationId: string,
    closed: boolean,
  ): Promise<boolean> {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      const item = await tx.costItem.findFirst({
        where: { id, eventId, organizationId },
        select: { closedAt: true },
      })
      if (!item) return false
      if (Boolean(item.closedAt) !== closed)
        await tx.costItem.updateMany({
          where: { id, eventId, organizationId },
          data: { closedAt: closed ? new Date() : null },
        })
      return true
    })
  }
}
