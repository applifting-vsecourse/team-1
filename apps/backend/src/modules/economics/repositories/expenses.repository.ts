import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { CostItem, paidAmount } from "@/modules/economics/domain/cost-item"
import { Expense, ExpenseInput } from "@/modules/economics/domain/expense"
import { lockedByEvent } from "@/modules/economics/repositories/cost-items.repository"
import { Injectable } from "@nestjs/common"

const select = {
  id: true,
  costItemId: true,
  amount: true,
  date: true,
  description: true,
} satisfies Prisma.ExpenseSelect

/** The ids an expense is looked up by: all of them have to fit. */
export type ExpenseKey = {
  id: string
  costItemId: string
  eventId: string
  organizationId: string
}

@Injectable()
export class ExpensesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Oldest day first; expenses of one day in the order they were recorded. */
  findByEvent(eventId: string, organizationId: string): Promise<Expense[]> {
    return this.prisma.expense.findMany({
      where: { eventId, organizationId },
      select,
      orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    })
  }

  /**
   * @returns the item as it was before the new expense, with the sum already paid; null when
   * the event has no such item.
   */
  create(
    costItemId: string,
    eventId: string,
    organizationId: string,
    expense: ExpenseInput,
  ): Promise<{ id: string; item: CostItem; paidBefore: number } | null> {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      const row = await tx.costItem.findFirst({
        where: { id: costItemId, eventId, organizationId },
        include: { expenses: { select: { amount: true } } },
      })
      if (!row) return null
      const { expenses, ...item } = row
      const { id } = await tx.expense.create({
        data: { ...expense, costItemId, eventId, organizationId },
        select: { id: true },
      })
      return { id, item, paidBefore: paidAmount(expenses) }
    })
  }

  /** @returns false when the item of the event has no such expense. */
  async update(key: ExpenseKey, expense: ExpenseInput): Promise<boolean> {
    const { count } = await this.prisma.expense.updateMany({ where: key, data: expense })
    return count > 0
  }

  /** @returns false when the item of the event has no such expense. */
  async delete(key: ExpenseKey): Promise<boolean> {
    const { count } = await this.prisma.expense.deleteMany({ where: key })
    return count > 0
  }
}
