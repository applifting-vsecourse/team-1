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
  applicationTerm: {
    select: {
      application: { select: { id: true, number: true, firstName: true, lastName: true } },
    },
  },
} satisfies Prisma.IncomeItemSelect

type IncomeRow = Prisma.IncomeItemGetPayload<{ select: typeof select }>

const toIncome = ({ applicationTerm, ...income }: IncomeRow): IncomeItem => ({
  ...income,
  application: applicationTerm && {
    id: applicationTerm.application.id,
    number: applicationTerm.application.number,
    name: `${applicationTerm.application.firstName} ${applicationTerm.application.lastName}`,
  },
})

/** The ids an income is looked up by: all of them have to fit. */
export type IncomeItemKey = { id: string; eventId: string; organizationId: string }

@Injectable()
export class IncomeItemsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Oldest day first; incomes of one day in the order they were recorded. */
  findByEvent(eventId: string, organizationId: string, tx: Transaction): Promise<IncomeItem[]> {
    return prismaTransaction(tx)
      .incomeItem.findMany({
        where: { eventId, organizationId },
        select,
        orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      })
      .then((rows) => rows.map(toIncome))
  }

  async exists(key: IncomeItemKey): Promise<boolean> {
    return (await this.prisma.incomeItem.count({ where: key })) > 0
  }

  async findOne(key: IncomeItemKey, tx: Transaction): Promise<IncomeItem | null> {
    const row = await prismaTransaction(tx).incomeItem.findFirst({ where: key, select })
    return row && toIncome(row)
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
