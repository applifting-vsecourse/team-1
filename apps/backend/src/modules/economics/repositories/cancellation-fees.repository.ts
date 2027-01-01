import { PrismaService } from "@/core/prisma/prisma.service"
import { lockEventOfApplication, prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { computeTermPaid } from "@/modules/applications/domain/pricing"
import { CancellationFeeTerm, FeeChange } from "@/modules/economics/domain/cancellation-fee"
import { Injectable } from "@nestjs/common"

export type CancellationFeeContext = CancellationFeeTerm & {
  applicationTermId: string
  eventId: string
  organizationId: string
  incomeId: string | null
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
    await lockEventOfApplication(tx, applicationId)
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

  /** The kept amount of the terms of one application that have one, with what is paid for them. */
  async findKept(transaction: Transaction, applicationId: string): Promise<CancellationFeeTerm[]> {
    const tx = prismaTransaction(transaction)
    const rows = await tx.applicationTerm.findMany({
      where: { applicationId, cancellationFee: { isNot: null } },
      select: {
        status: true,
        priceCzk: true,
        payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
        cancellationFee: { select: { amount: true } },
      },
    })
    return rows.map((row) => ({
      status: row.status,
      priceCzk: row.priceCzk,
      paidCzk: computeTermPaid(row.payments),
      retainedCzk: row.cancellationFee?.amount ?? 0,
    }))
  }

  /** Stores a change the domain planned: the income row and the history entry. */
  async apply(
    transaction: Transaction,
    term: Pick<CancellationFeeContext, "applicationTermId" | "eventId" | "organizationId">,
    change: FeeChange,
    /** `date` stays as it is when null (a refund does not move the income). */
    input: { name: string; date: Date | null; userId: string },
  ): Promise<void> {
    const tx = prismaTransaction(transaction)
    const where = { applicationTermId: term.applicationTermId }
    if (change.income === "create")
      await tx.incomeItem.create({
        data: {
          eventId: term.eventId,
          organizationId: term.organizationId,
          ...where,
          kind: "CANCELLATION_FEE",
          name: input.name,
          amount: change.balanceCzk,
          date: input.date ?? new Date(),
        },
      })
    else if (change.income === "update")
      await tx.incomeItem.update({
        where,
        data: { amount: change.balanceCzk, ...(input.date && { date: input.date }) },
      })
    else await tx.incomeItem.delete({ where })
    await tx.cancellationFeeEntry.create({
      data: {
        organizationId: term.organizationId,
        applicationTermId: term.applicationTermId,
        kind: change.kind,
        amountCzk: change.amountCzk,
        balanceCzk: change.balanceCzk,
        createdById: input.userId,
      },
    })
  }
}
