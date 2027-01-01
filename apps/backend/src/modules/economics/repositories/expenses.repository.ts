import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { CostItem, ExpenseAmount, paidAmount } from "@/modules/economics/domain/cost-item"
import { Expense, ExpenseInput, StoredExpense } from "@/modules/economics/domain/expense"
import { ExpenseReceipt, ReceiptChanges } from "@/modules/economics/domain/expense-receipt"
import { countParticipations } from "@/modules/economics/repositories/cost-items.repository"
import { Injectable } from "@nestjs/common"

const select = {
  id: true,
  updatedAt: true,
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

/** The ids an expense is looked up by: all of them have to fit. */
export type ExpenseKey = {
  id: string
  costItemId: string | null
  eventId: string
  organizationId: string
}

type ExpenseKeyScope = Omit<ExpenseKey, "id">

@Injectable()
export class ExpensesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async totalsBySource(
    tx: Transaction,
    eventId: string,
    organizationId: string,
    excludeId?: string,
  ): Promise<ExpenseAmount[]> {
    const groups = await prismaTransaction(tx).expense.groupBy({
      by: ["costItemId", "fromReserve"],
      where: { eventId, organizationId, ...(excludeId && { id: { not: excludeId } }) },
      _sum: { amount: true },
    })
    return groups.map(({ costItemId, fromReserve, _sum }) => ({
      costItemId,
      fromReserve,
      amount: _sum.amount ?? 0,
    }))
  }

  /** Oldest day first; expenses of one day in the order they were recorded. */
  async findByEvent(eventId: string, organizationId: string, tx: Transaction): Promise<Expense[]> {
    const rows = await prismaTransaction(tx).expense.findMany({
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

  async loadItem(
    scope: ExpenseKeyScope & { costItemId: string },
    transaction: Transaction,
  ): Promise<{ item: CostItem; paidBefore: number; participantCount: number } | null> {
    const tx = prismaTransaction(transaction)
    const { costItemId, eventId, organizationId } = scope
    const row = await tx.costItem.findFirst({
      where: { id: costItemId, eventId, organizationId },
      include: {
        expenses: {
          where: { eventId, organizationId, fromReserve: false },
          select: { amount: true },
        },
      },
    })
    if (!row) return null
    const { expenses, ...item } = row
    const participantCount =
      item.calculation === "PER_PARTICIPANT"
        ? await countParticipations(tx, eventId, organizationId)
        : 0
    return { item, paidBefore: paidAmount(expenses), participantCount }
  }

  findDraft(
    organizationId: string,
    eventId: string,
    id: string,
    transaction?: Transaction,
  ): Promise<Expense | null> {
    const client = transaction ? prismaTransaction(transaction) : this.prisma
    return client.expense.findFirst({
      where: { organizationId, eventId, id },
      select,
    })
  }

  /** The claim commits with the expense, but survives deletion of the expense or its item. */
  async claimDraft(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    id: string,
  ): Promise<boolean> {
    const { count } = await prismaTransaction(tx).recordedExpenseDraft.createMany({
      data: { id, organizationId, eventId },
      skipDuplicates: true,
    })
    return count === 1
  }

  async insert(
    scope: ExpenseKeyScope,
    expense: ExpenseInput,
    receipts: ReceiptChanges,
    transaction: Transaction,
  ): Promise<{ id: string }> {
    const tx = prismaTransaction(transaction)
    const id = receipts.draftId
    const created = await tx.expense.create({
      data: {
        id,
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

  findForChange(
    tx: Transaction,
    key: ExpenseKey,
  ): Promise<(StoredExpense & { costItem: { closedAt: Date | null } | null }) | null> {
    return prismaTransaction(tx).expense.findFirst({
      where: key,
      select: {
        updatedAt: true,
        amount: true,
        fromReserve: true,
        date: true,
        description: true,
        costItem: { select: { closedAt: true } },
      },
    })
  }

  async update(
    key: ExpenseKey,
    expense: StoredExpense,
    receipts: ReceiptChanges,
    transaction: Transaction,
  ): Promise<void> {
    const tx = prismaTransaction(transaction)
    const expenseId = key.id
    const { additions, removeIds, legacy } = receipts
    await tx.expense.update({ where: key, data: expense })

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

  async delete(tx: Transaction, key: ExpenseKey): Promise<void> {
    await prismaTransaction(tx).expense.delete({ where: key })
  }
}
