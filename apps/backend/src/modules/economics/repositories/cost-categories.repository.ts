import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import {
  CostCategory,
  CostCategoryUse,
  ListedCostCategory,
  newCostCategoryPosition,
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

/** The first item of a category over all events of the organization. */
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

  findByOrganization(organizationId: string): Promise<CostCategory[]> {
    return this.prisma.costCategory.findMany({ where: { organizationId }, select, orderBy })
  }

  async findWithUse(organizationId: string): Promise<ListedCostCategory[]> {
    const categories = await this.prisma.costCategory.findMany({
      where: { organizationId },
      select: { ...select, items: firstUse(organizationId) },
      orderBy,
    })
    return categories.map(({ items, ...category }) => ({ ...category, usedBy: toUse(items) }))
  }

  /**
   * Adds a category after the others, before „Ostatní“, which stays last. `check` throws when the
   * others do not allow it.
   */
  create(
    organizationId: string,
    name: string,
    check: (categories: CostCategory[]) => void,
  ): Promise<{ id: string }> {
    return this.locked(organizationId, async (tx, categories) => {
      check(categories)
      const { position, last } = newCostCategoryPosition(categories)
      if (last) {
        await tx.costCategory.update({
          where: { id: last.id, organizationId },
          data: { position: last.position },
        })
      }
      return tx.costCategory.create({
        data: { organizationId, name, position },
        select: { id: true },
      })
    })
  }

  /** `nameFrom` answers the name to store, or throws when the change is not allowed. */
  rename(
    id: string,
    organizationId: string,
    nameFrom: (categories: CostCategory[]) => string | null,
  ): Promise<void> {
    return this.locked(organizationId, async (tx, categories) => {
      const name = nameFrom(categories)
      await tx.costCategory.updateMany({ where: { id, organizationId }, data: { name } })
    })
  }

  /**
   * Removes the category. `check` gets the first item using it and throws when it has to stay.
   */
  delete(
    id: string,
    organizationId: string,
    check: (categories: CostCategory[], use: CostCategoryUse | null) => void,
  ): Promise<void> {
    return this.locked(organizationId, async (tx, categories) => {
      // Waits for an item just being saved into the category: its foreign key holds the row.
      await tx.$queryRaw`SELECT id FROM cost_category WHERE id = ${id} AND "organizationId" = ${organizationId} FOR UPDATE`
      const category = await tx.costCategory.findUnique({
        where: { id, organizationId },
        select: { items: firstUse(organizationId) },
      })
      check(categories, toUse(category?.items ?? []))
      await tx.costCategory.deleteMany({ where: { id, organizationId } })
    })
  }

  /** One change of an organization's categories at a time, so two cannot pass the same check. */
  private locked<T>(
    organizationId: string,
    write: (tx: Prisma.TransactionClient, categories: CostCategory[]) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      // NO KEY: rows that only refer to the organization can still be written.
      await tx.$queryRaw`SELECT id FROM organization WHERE id = ${organizationId} FOR NO KEY UPDATE`
      return write(
        tx,
        await tx.costCategory.findMany({ where: { organizationId }, select, orderBy }),
      )
    })
  }
}
