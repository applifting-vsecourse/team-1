import { PrismaService } from "@/core/prisma/prisma.service"
import { CostItem, CostItemInput } from "@/modules/economics/domain/cost-item"
import { Injectable } from "@nestjs/common"

@Injectable()
export class CostItemsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEvent(eventId: string, organizationId: string): Promise<CostItem[]> {
    return this.prisma.costItem.findMany({
      where: { eventId, organizationId },
      select: { id: true, categoryId: true, name: true, calculation: true, amount: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
  }

  create(eventId: string, organizationId: string, item: CostItemInput): Promise<{ id: string }> {
    return this.prisma.costItem.create({
      data: { ...item, eventId, organizationId },
      select: { id: true },
    })
  }

  /** @returns false when the event has no such item. */
  async update(
    id: string,
    eventId: string,
    organizationId: string,
    item: CostItemInput,
  ): Promise<boolean> {
    const { count } = await this.prisma.costItem.updateMany({
      where: { id, eventId, organizationId },
      data: item,
    })
    return count > 0
  }

  /** @returns false when the event has no such item. */
  async delete(id: string, eventId: string, organizationId: string): Promise<boolean> {
    const { count } = await this.prisma.costItem.deleteMany({
      where: { id, eventId, organizationId },
    })
    return count > 0
  }
}
