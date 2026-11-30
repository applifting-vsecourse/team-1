import { PrismaService } from "@/core/prisma/prisma.service"
import { CostItem, NewCostItem } from "@/modules/economics/domain/cost-item"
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

  create(eventId: string, organizationId: string, item: NewCostItem): Promise<{ id: string }> {
    return this.prisma.costItem.create({
      data: { ...item, eventId, organizationId },
      select: { id: true },
    })
  }
}
