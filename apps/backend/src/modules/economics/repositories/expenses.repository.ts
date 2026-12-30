import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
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
  fromReserve: true,
  receipts: {
    select: { id: true, fileName: true, contentType: true },
    orderBy: { position: "asc" },
  },
} satisfies Prisma.ExpenseSelect

/** The reserve as it was before a new draw, for the change the draw makes to the costs. */
export type DrawnReserve = { amount: number; paidBefore: number; closed: boolean }

type WriteBlocked = "MISSING" | "CLOSED" | "NO_RESERVE" | "RESERVE_CLOSED"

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
   * participations its plan is counted from, and the reserve when the expense is drawn from it;
   * null when the event has no such item; "CLOSED" when the item is closed; "NO_RESERVE" and
   * "RESERVE_CLOSED" when a draw has no open reserve.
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
        reserve: DrawnReserve | null
      }
    | "CLOSED"
    | "NO_RESERVE"
    | "RESERVE_CLOSED"
    | null
  > {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      const row = await tx.costItem.findFirst({
        where: { id: costItemId, eventId, organizationId },
        include: { expenses: { select: { amount: true } } },
      })
      if (!row) return null
      if (row.closedAt) return "CLOSED"
      const reserve = expense.fromReserve
        ? await this.drawnReserve(tx, eventId, organizationId)
        : null
      if (expense.fromReserve && !reserve) return "NO_RESERVE"
      if (reserve?.closed) return "RESERVE_CLOSED"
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
      return { id, item, paidBefore: paidAmount(expenses), participantCount, reserve }
    })
  }

  /** @returns the reserve as it was before a draw; "NO_RESERVE" and "RESERVE_CLOSED" as `create`. */
  createUnassigned(
    eventId: string,
    organizationId: string,
    expense: ExpenseInput,
    receipts: ReceiptChanges,
  ): Promise<{ id: string; reserve: DrawnReserve | null } | "NO_RESERVE" | "RESERVE_CLOSED"> {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      const reserve = expense.fromReserve
        ? await this.drawnReserve(tx, eventId, organizationId)
        : null
      if (expense.fromReserve && !reserve) return "NO_RESERVE"
      if (reserve?.closed) return "RESERVE_CLOSED"
      const { id } = await this.insert(
        tx,
        { costItemId: null, eventId, organizationId },
        expense,
        receipts,
      )
      return { id, reserve }
    })
  }

  /** The reserve with what was already drawn from it; null when the event has none. */
  private async drawnReserve(
    tx: Prisma.TransactionClient,
    eventId: string,
    organizationId: string,
  ): Promise<DrawnReserve | null> {
    const reserve = await tx.eventReserve.findFirst({
      where: { eventId, organizationId },
      select: { amount: true, closedAt: true },
    })
    if (!reserve) return null
    const { _sum } = await tx.expense.aggregate({
      where: { eventId, organizationId, fromReserve: true },
      _sum: { amount: true },
    })
    return {
      amount: reserve.amount,
      paidBefore: _sum.amount ?? 0,
      closed: reserve.closedAt !== null,
    }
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

  async findReceiptIds(key: ExpenseKey, tx: Transaction): Promise<string[]> {
    const rows = await prismaTransaction(tx).expenseReceipt.findMany({
      where: { expenseId: key.id, expense: key },
      select: { id: true },
    })
    return rows.map(({ id }) => id)
  }

  /**
   * @returns "MISSING" when the item of the event has no such expense, "CLOSED" when it is
   * closed, "NO_RESERVE" when the expense is to be drawn from a reserve the event does not have
   * and "RESERVE_CLOSED" when the reserve it is, or is to be, drawn from is closed.
   */
  update(
    key: ExpenseKey,
    expense: ExpenseInput,
    receipts: ReceiptChanges,
    transaction: Transaction,
  ): Promise<"UPDATED" | WriteBlocked> {
    return this.whileOpen(key, prismaTransaction(transaction), expense.fromReserve, async (tx) => {
      const expenseId = key.id
      const { additions, removeIds, legacy } = receipts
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

  /** @returns why it was not deleted, as `update`. */
  delete(key: ExpenseKey): Promise<"DELETED" | WriteBlocked> {
    return lockedByEvent(this.prisma, key.eventId, (tx) =>
      this.whileOpen(key, tx, false, async (client) => {
        const { count } = await client.expense.deleteMany({ where: key })
        return count > 0 ? "DELETED" : "MISSING"
      }),
    )
  }

  /**
   * The caller holds the event lock until the write completes. An expense drawn from the reserve,
   * before or after the write, needs the reserve open (D-212).
   */
  private async whileOpen<T extends string>(
    { id, costItemId, eventId, organizationId }: ExpenseKey,
    tx: Prisma.TransactionClient,
    drawsAfter: boolean,
    write: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T | WriteBlocked> {
    if (costItemId !== null) {
      const item = await tx.costItem.findFirst({
        where: { id: costItemId, eventId, organizationId },
        select: { closedAt: true },
      })
      if (!item) return "MISSING"
      if (item.closedAt) return "CLOSED"
    }
    const current = await tx.expense.findFirst({
      where: { id, costItemId, eventId, organizationId },
      select: { fromReserve: true },
    })
    if (!current) return "MISSING"
    if (current.fromReserve || drawsAfter) {
      const reserve = await tx.eventReserve.findFirst({
        where: { eventId, organizationId },
        select: { closedAt: true },
      })
      if (!reserve) return "NO_RESERVE"
      if (reserve.closedAt) return "RESERVE_CLOSED"
    }
    return write(tx)
  }
}
