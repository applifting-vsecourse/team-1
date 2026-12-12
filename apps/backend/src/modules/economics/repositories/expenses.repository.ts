import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { CostItem, paidAmount } from "@/modules/economics/domain/cost-item"
import { Expense, ExpenseInput } from "@/modules/economics/domain/expense"
import { ExpenseReceipt } from "@/modules/economics/domain/expense-receipt"
import {
  countParticipations,
  lockedByEvent,
} from "@/modules/economics/repositories/cost-items.repository"
import { Injectable } from "@nestjs/common"

const select = {
  id: true,
  costItemId: true,
  amount: true,
  date: true,
  description: true,
  receipt: { select: { fileName: true, contentType: true } },
} satisfies Prisma.ExpenseSelect

/** The ids an expense is looked up by: all of them have to fit. */
export type ExpenseKey = {
  id: string
  costItemId: string | null
  eventId: string
  organizationId: string
}

@Injectable()
export class ExpensesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Oldest day first; expenses of one day in the order they were recorded. */
  async findByEvent(eventId: string, organizationId: string): Promise<Expense[]> {
    const rows = await this.prisma.expense.findMany({
      where: { eventId, organizationId },
      select,
      orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    })
    return rows.map(({ receipt, ...expense }) => ({
      ...expense,
      receiptFileName: receipt?.fileName,
      receiptContentType: receipt?.contentType,
    }))
  }

  /**
   * Records the expense together with everything its answer needs, so that nothing can fail
   * after it is stored and make the organizer send it twice.
   *
   * @returns the item as it was before the new expense, with the sum already paid and the
   * participations its plan is counted from; null when the event has no such item; "CLOSED"
   * when the item is closed.
   */
  create(
    costItemId: string,
    eventId: string,
    organizationId: string,
    expense: ExpenseInput,
    receipt?: ExpenseReceipt | null,
  ): Promise<
    | {
        id: string
        item: CostItem
        paidBefore: number
        participantCount: number
      }
    | "CLOSED"
    | null
  > {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      const row = await tx.costItem.findFirst({
        where: { id: costItemId, eventId, organizationId },
        include: { expenses: { select: { amount: true } } },
      })
      if (!row) return null
      if (row.closedAt) return "CLOSED"
      const { expenses, ...item } = row
      // Only a PER_PARTICIPANT item has a plan that depends on them.
      const participantCount =
        item.calculation === "PER_PARTICIPANT"
          ? await countParticipations(tx, eventId, organizationId)
          : 0
      const { id } = await tx.expense.create({
        data: {
          ...expense,
          costItemId,
          eventId,
          organizationId,
          ...(receipt && { receipt: { create: receipt } }),
        },
        select: { id: true },
      })
      return { id, item, paidBefore: paidAmount(expenses), participantCount }
    })
  }

  createUnassigned(
    eventId: string,
    organizationId: string,
    expense: ExpenseInput,
    receipt?: ExpenseReceipt | null,
  ): Promise<{ id: string }> {
    return this.prisma.expense.create({
      data: {
        ...expense,
        costItemId: null,
        eventId,
        organizationId,
        ...(receipt && { receipt: { create: receipt } }),
      },
      select: { id: true },
    })
  }

  /** @returns "MISSING" when the item of the event has no such expense, "CLOSED" when it is closed. */
  update(
    key: ExpenseKey,
    expense: ExpenseInput,
    receipt?: ExpenseReceipt | null,
  ): Promise<"UPDATED" | "MISSING" | "CLOSED"> {
    return this.whileOpen(key, async (tx) => {
      const { count } = await tx.expense.updateMany({ where: key, data: expense })
      if (!count) return "MISSING"
      const where = { expenseId: key.id }
      if (receipt) {
        await tx.expenseReceipt.upsert({
          where,
          create: { ...where, ...receipt },
          update: receipt,
        })
      } else if (receipt === null) {
        await tx.expenseReceipt.deleteMany({ where })
      }
      return "UPDATED"
    })
  }

  /** Null means the expense is missing; a null receipt means the expense has no attachment. */
  async findReceipt(
    key: Omit<ExpenseKey, "costItemId">,
  ): Promise<{ receipt: ExpenseReceipt | null } | null> {
    return this.prisma.expense.findFirst({
      where: key,
      select: { receipt: { select: { data: true, contentType: true, fileName: true } } },
    })
  }

  /** @returns "MISSING" when the item of the event has no such expense, "CLOSED" when it is closed. */
  delete(key: ExpenseKey): Promise<"DELETED" | "MISSING" | "CLOSED"> {
    return this.whileOpen(key, async (tx) => {
      const { count } = await tx.expense.deleteMany({ where: key })
      return count > 0 ? "DELETED" : "MISSING"
    })
  }

  /** Runs the write under the lock of the event, unless its item is closed or the event has no such item. */
  private whileOpen<T extends string>(
    { costItemId, eventId, organizationId }: ExpenseKey,
    write: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T | "MISSING" | "CLOSED"> {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      // An expense without an item has nothing to close it.
      if (costItemId === null) return write(tx)
      const item = await tx.costItem.findFirst({
        where: { id: costItemId, eventId, organizationId },
        select: { closedAt: true },
      })
      if (!item) return "MISSING"
      if (item.closedAt) return "CLOSED"
      return write(tx)
    })
  }
}
