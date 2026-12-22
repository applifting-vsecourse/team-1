import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { CostItem, paidAmount } from "@/modules/economics/domain/cost-item"
import { Expense, ExpenseInput } from "@/modules/economics/domain/expense"
import { ExpenseReceipt, ReceiptChanges } from "@/modules/economics/domain/expense-receipt"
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
  receipts: {
    select: { id: true, fileName: true, contentType: true },
    orderBy: { position: "asc" },
  },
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
    return rows.map(({ receipts, ...expense }) => {
      const legacy = receipts.find((receipt) => receipt.id === expense.id)
      return {
        ...expense,
        receipts,
        receiptFileName: legacy?.fileName,
        receiptContentType: legacy?.contentType,
      }
    })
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
    receipts: ReceiptChanges,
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
      const { id } = await this.insert(
        tx,
        { costItemId, eventId, organizationId },
        expense,
        receipts,
      )
      return { id, item, paidBefore: paidAmount(expenses), participantCount }
    })
  }

  createUnassigned(
    eventId: string,
    organizationId: string,
    expense: ExpenseInput,
    receipts: ReceiptChanges,
  ): Promise<{ id: string }> {
    return this.prisma.$transaction((tx) =>
      this.insert(tx, { costItemId: null, eventId, organizationId }, expense, receipts),
    )
  }

  private async insert(
    tx: Prisma.TransactionClient,
    scope: Omit<ExpenseKey, "id">,
    expense: ExpenseInput,
    receipts: ReceiptChanges,
  ): Promise<{ id: string }> {
    const created = await tx.expense.create({
      data: {
        ...expense,
        ...scope,
        receipts: { create: receipts.additions.map((file, position) => ({ ...file, position })) },
      },
      select: { id: true },
    })
    if (receipts.legacy) {
      // The singular API owns the receipt whose ID matches the expense ID.
      await tx.expenseReceipt.create({
        data: { ...receipts.legacy, expenseId: created.id, id: created.id, position: 0 },
      })
    }
    return created
  }

  /** @returns "MISSING" when the item of the event has no such expense, "CLOSED" when it is closed. */
  update(
    key: ExpenseKey,
    expense: ExpenseInput,
    receipts: ReceiptChanges,
  ): Promise<"UPDATED" | "MISSING" | "CLOSED"> {
    return this.whileOpen(key, async (tx) => {
      const expenseId = key.id
      const { additions, removeIds, legacy } = receipts
      if (removeIds.length) {
        // Check the whole selection under the event lock before changing the expense.
        const existing = await tx.expenseReceipt.findMany({
          where: { expenseId, expense: key },
          select: { id: true },
        })
        const available = new Set(existing.map(({ id }) => id))
        if (removeIds.some((id) => !available.has(id))) return "MISSING"
      }
      const { count } = await tx.expense.updateMany({ where: key, data: expense })
      if (!count) return "MISSING"

      if (removeIds.length) {
        await tx.expenseReceipt.deleteMany({ where: { expenseId, id: { in: removeIds } } })
      }
      if (additions.length || legacy) {
        const last = await tx.expenseReceipt.findFirst({
          where: { expenseId },
          orderBy: { position: "desc" },
          select: { position: true },
        })
        const start = (last?.position ?? -1) + 1
        if (legacy) {
          await tx.expenseReceipt.upsert({
            where: { id: expenseId, expenseId },
            create: { expenseId, id: expenseId, position: start, ...legacy },
            update: legacy,
          })
        } else {
          await tx.expenseReceipt.createMany({
            data: additions.map((file, index) => ({ expenseId, position: start + index, ...file })),
          })
        }
      } else if (legacy === null) {
        await tx.expenseReceipt.deleteMany({ where: { id: expenseId, expenseId } })
      }
      return "UPDATED"
    })
  }

  /** A missing expense and one without the requested receipt have different responses. */
  async findReceipt(
    key: Omit<ExpenseKey, "costItemId">,
    receiptId?: string,
  ): Promise<{ receipts: ExpenseReceipt[] } | null> {
    return this.prisma.expense.findFirst({
      where: key,
      select: {
        receipts: {
          where: { id: receiptId ?? key.id },
          select: { data: true, contentType: true, fileName: true },
        },
      },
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
