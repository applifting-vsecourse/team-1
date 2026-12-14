import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { IncomeItem, IncomeItemInput } from "@/modules/economics/domain/income-item"
import { Injectable } from "@nestjs/common"

const select = {
  id: true,
  name: true,
  amount: true,
  date: true,
  kind: true,
} satisfies Prisma.IncomeItemSelect

/** The ids an income is looked up by: all of them have to fit. */
export type IncomeItemKey = { id: string; eventId: string; organizationId: string }

@Injectable()
export class IncomeItemsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Oldest day first; incomes of one day in the order they were recorded. */
  findByEvent(eventId: string, organizationId: string): Promise<IncomeItem[]> {
    return this.prisma.incomeItem.findMany({
      where: { eventId, organizationId },
      select,
      orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    })
  }

  async exists(key: IncomeItemKey): Promise<boolean> {
    return (await this.prisma.incomeItem.count({ where: key })) > 0
  }

  findOne(key: IncomeItemKey, tx: Transaction): Promise<IncomeItem | null> {
    return prismaTransaction(tx).incomeItem.findFirst({ where: key, select })
  }

  async insert(
    eventId: string,
    organizationId: string,
    income: IncomeItemInput,
  ): Promise<{ id: string }> {
    return this.prisma.incomeItem.create({
      data: { ...income, eventId, organizationId },
      select: { id: true },
    })
  }

  async update(key: IncomeItemKey, income: IncomeItemInput, tx: Transaction): Promise<void> {
    await prismaTransaction(tx).incomeItem.updateMany({ where: key, data: income })
  }

  async delete(key: IncomeItemKey, tx: Transaction): Promise<void> {
    await prismaTransaction(tx).incomeItem.deleteMany({ where: key })
  }
}
