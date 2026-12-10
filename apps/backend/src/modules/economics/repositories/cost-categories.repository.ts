import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import {
  CostCategory,
  CostCategoryUse,
  ListedCostCategory,
} from "@/modules/economics/domain/cost-category"
import { Injectable } from "@nestjs/common"

const select = {
  id: true,
  defaultKey: true,
  name: true,
  position: true,
} satisfies Prisma.CostCategorySelect

const orderBy = [
  { position: "asc" },
  { createdAt: "asc" },
] satisfies Prisma.CostCategoryOrderByWithRelationInput[]

/** The first item of a category. */
const firstUse = (organizationId: string) =>
  ({
    where: { organizationId },
    select: { name: true, event: { select: { name: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 1,
  }) satisfies Prisma.CostCategory$itemsArgs

const toUse = ([item]: { name: string; event: { name: string } }[]): CostCategoryUse | null =>
  item ? { item: item.name, event: item.event.name } : null

@Injectable()
export class CostCategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEvent(eventId: string, organizationId: string, tx?: Transaction): Promise<CostCategory[]> {
    const client = tx ? prismaTransaction(tx) : this.prisma
    return client.costCategory.findMany({ where: { eventId, organizationId }, select, orderBy })
  }

  async findWithUse(eventId: string, organizationId: string): Promise<ListedCostCategory[]> {
    const categories = await this.prisma.costCategory.findMany({
      where: { eventId, organizationId },
      select: { ...select, items: firstUse(organizationId) },
      orderBy,
    })
    return categories.map(({ items, ...category }) => ({ ...category, usedBy: toUse(items) }))
  }

  /**
   * The first item using the category. Locks the category first, so it waits for an item just being
   * saved into it: that item's foreign key holds the row.
   */
  async lockAndFindUse(
    id: string,
    organizationId: string,
    tx: Transaction,
  ): Promise<CostCategoryUse | null> {
    const client = prismaTransaction(tx)
    await client.$queryRaw`SELECT id FROM cost_category WHERE id = ${id} AND "organizationId" = ${organizationId} FOR UPDATE`
    const category = await client.costCategory.findUnique({
      where: { id, organizationId },
      select: { items: firstUse(organizationId) },
    })
    return toUse(category?.items ?? [])
  }

  insert(
    eventId: string,
    organizationId: string,
    name: string,
    position: number,
    tx: Transaction,
  ): Promise<{ id: string }> {
    return prismaTransaction(tx).costCategory.create({
      data: { eventId, organizationId, name, position },
      select: { id: true },
    })
  }

  async update(
    id: string,
    organizationId: string,
    data: { name?: string | null; position?: number },
    tx: Transaction,
  ): Promise<void> {
    await prismaTransaction(tx).costCategory.updateMany({ where: { id, organizationId }, data })
  }

  async delete(id: string, organizationId: string, tx: Transaction): Promise<void> {
    await prismaTransaction(tx).costCategory.deleteMany({ where: { id, organizationId } })
  }
}
