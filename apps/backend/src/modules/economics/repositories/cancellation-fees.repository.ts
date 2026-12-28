import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { computeTermPaid } from "@/modules/applications/domain/pricing"
import { CancellationFeeTerm } from "@/modules/economics/domain/cancellation-fee"
import { Injectable } from "@nestjs/common"

type EntryKind = "WRITTEN" | "EDITED" | "DELETED" | "REFUNDED"

export type CancellationFeeContext = CancellationFeeTerm & {
  applicationTermId: string
  eventId: string
  organizationId: string
  incomeId: string | null
}

/** What a payment or a refund of the kept amount needs inside its own transaction. */
export async function recordRetainedRefund(
  tx: Prisma.TransactionClient,
  input: { applicationTermId: string; organizationId: string; userId: string; amountCzk: number },
): Promise<void> {
  const income = await tx.incomeItem.findUniqueOrThrow({
    where: { applicationTermId: input.applicationTermId },
    select: { id: true, amount: true },
  })
  const balance = income.amount - input.amountCzk
  if (balance > 0)
    await tx.incomeItem.update({ where: { id: income.id }, data: { amount: balance } })
  else await tx.incomeItem.delete({ where: { id: income.id } })
  await tx.cancellationFeeEntry.create({
    data: {
      organizationId: input.organizationId,
      applicationTermId: input.applicationTermId,
      kind: "REFUNDED",
      amountCzk: input.amountCzk,
      balanceCzk: Math.max(0, balance),
      createdById: input.userId,
    },
  })
}

@Injectable()
export class CancellationFeesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The event of the term of an application, for the lock; null for a foreign or unknown one. */
  async findEventId(
    applicationId: string,
    termId: string,
    organizationId: string,
  ): Promise<string | null> {
    const row = await this.prisma.applicationTerm.findFirst({
      where: { applicationId, termId, organizationId },
      select: { application: { select: { eventId: true } } },
    })
    return row?.application.eventId ?? null
  }

  /** Reads the term under the application lock, so a payment cannot slip between read and write. */
  async lockAndFind(
    transaction: Transaction,
    applicationId: string,
    termId: string,
    organizationId: string,
  ): Promise<CancellationFeeContext | null> {
    const tx = prismaTransaction(transaction)
    await tx.$queryRaw`SELECT id FROM application WHERE id = ${applicationId} AND "organizationId" = ${organizationId} FOR UPDATE`
    const row = await tx.applicationTerm.findFirst({
      where: { applicationId, termId, organizationId },
      select: {
        id: true,
        status: true,
        priceCzk: true,
        application: { select: { eventId: true } },
        payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
        cancellationFee: { select: { id: true, amount: true } },
      },
    })
    if (!row) return null
    return {
      applicationTermId: row.id,
      eventId: row.application.eventId,
      organizationId,
      status: row.status,
      priceCzk: row.priceCzk,
      paidCzk: computeTermPaid(row.payments),
      retainedCzk: row.cancellationFee?.amount ?? 0,
      incomeId: row.cancellationFee?.id ?? null,
    }
  }

  async write(
    transaction: Transaction,
    term: CancellationFeeContext,
    input: { amountCzk: number; name: string; date: Date; userId: string },
  ): Promise<void> {
    const tx = prismaTransaction(transaction)
    if (term.incomeId)
      await tx.incomeItem.update({
        where: { id: term.incomeId },
        data: { amount: input.amountCzk, date: input.date },
      })
    else
      await tx.incomeItem.create({
        data: {
          eventId: term.eventId,
          organizationId: term.organizationId,
          applicationTermId: term.applicationTermId,
          kind: "CANCELLATION_FEE",
          name: input.name,
          amount: input.amountCzk,
          date: input.date,
        },
      })
    await this.log(
      tx,
      term,
      term.incomeId ? "EDITED" : "WRITTEN",
      input.amountCzk,
      input.amountCzk,
      input.userId,
    )
  }

  async remove(
    transaction: Transaction,
    term: CancellationFeeContext,
    userId: string,
  ): Promise<void> {
    const tx = prismaTransaction(transaction)
    await tx.incomeItem.deleteMany({ where: { applicationTermId: term.applicationTermId } })
    await this.log(tx, term, "DELETED", term.retainedCzk, 0, userId)
  }

  private log(
    tx: Prisma.TransactionClient,
    term: CancellationFeeContext,
    kind: EntryKind,
    amountCzk: number,
    balanceCzk: number,
    userId: string,
  ) {
    return tx.cancellationFeeEntry.create({
      data: {
        organizationId: term.organizationId,
        applicationTermId: term.applicationTermId,
        kind,
        amountCzk,
        balanceCzk,
        createdById: userId,
      },
    })
  }
}
