import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import {
  CostItem,
  CostItemInput,
  COUNTED_PARTICIPATION_STATUSES,
} from "@/modules/economics/domain/cost-item"
import { Injectable } from "@nestjs/common"

const select = {
  id: true,
  categoryId: true,
  name: true,
  calculation: true,
  amount: true,
  quantity: true,
} satisfies Prisma.CostItemSelect

/** Says whether the event may have a new or changed item next to these other ones. */
type Allows = (others: CostItem[]) => boolean

@Injectable()
export class CostItemsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEvent(eventId: string, organizationId: string): Promise<CostItem[]> {
    return this.prisma.costItem.findMany({
      where: { eventId, organizationId },
      select,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
  }

  /** Applications in a term that count (D-215): one per term, over all terms of the event. */
  countParticipations(eventId: string, organizationId: string): Promise<number> {
    return this.prisma.applicationTerm.count({
      where: {
        organizationId,
        status: { in: [...COUNTED_PARTICIPATION_STATUSES] },
        application: { eventId },
      },
    })
  }

  /** @returns null when the other items of the event do not allow it. */
  create(
    eventId: string,
    organizationId: string,
    item: CostItemInput,
    allows: Allows,
  ): Promise<{ id: string } | null> {
    return this.locked(eventId, async (tx) => {
      const others = await tx.costItem.findMany({ where: { eventId, organizationId }, select })
      if (!allows(others)) return null
      return tx.costItem.create({
        data: { ...item, eventId, organizationId },
        select: { id: true },
      })
    })
  }

  /** @returns "MISSING" when the event has no such item, "REFUSED" when the others do not allow it. */
  update(
    id: string,
    eventId: string,
    organizationId: string,
    item: CostItemInput,
    allows: Allows,
  ): Promise<"UPDATED" | "MISSING" | "REFUSED"> {
    return this.locked(eventId, async (tx) => {
      const items = await tx.costItem.findMany({ where: { eventId, organizationId }, select })
      if (!items.some((row) => row.id === id)) return "MISSING"
      if (!allows(items.filter((row) => row.id !== id))) return "REFUSED"
      const { count } = await tx.costItem.updateMany({
        where: { id, eventId, organizationId },
        data: item,
      })
      return count > 0 ? "UPDATED" : "MISSING"
    })
  }

  /** One write at a time per event, so two of them cannot pass the same check. */
  private locked<T>(
    eventId: string,
    write: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${eventId} FOR UPDATE`
      return write(tx)
    })
  }

  /** @returns false when the event has no such item. */
  async delete(id: string, eventId: string, organizationId: string): Promise<boolean> {
    const { count } = await this.prisma.costItem.deleteMany({
      where: { id, eventId, organizationId },
    })
    return count > 0
  }
}
