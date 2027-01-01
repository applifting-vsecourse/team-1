import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Reserve } from "@/modules/economics/domain/reserve"
import { Injectable } from "@nestjs/common"

const select = { id: true, amount: true, closedAt: true } as const

@Injectable()
export class ReserveRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEvent(eventId: string, organizationId: string, tx?: Transaction): Promise<Reserve | null> {
    const client = tx ? prismaTransaction(tx) : this.prisma
    return client.eventReserve.findFirst({ where: { eventId, organizationId }, select })
  }

  async drawn(tx: Transaction, eventId: string, organizationId: string): Promise<number> {
    const { _sum } = await prismaTransaction(tx).expense.aggregate({
      where: { eventId, organizationId, fromReserve: true },
      _sum: { amount: true },
    })
    return _sum.amount ?? 0
  }

  create(
    tx: Transaction,
    eventId: string,
    organizationId: string,
    amount: number,
  ): Promise<{ id: string }> {
    return prismaTransaction(tx).eventReserve.create({
      data: { eventId, organizationId, amount },
      select: { id: true },
    })
  }

  update(
    tx: Transaction,
    eventId: string,
    organizationId: string,
    id: string,
    amount: number,
  ): Promise<{ id: string }> {
    return prismaTransaction(tx).eventReserve.update({
      where: { id, eventId, organizationId },
      data: { amount },
      select: { id: true },
    })
  }

  async setClosed(
    tx: Transaction,
    eventId: string,
    organizationId: string,
    id: string,
    closedAt: Date | null,
  ): Promise<void> {
    await prismaTransaction(tx).eventReserve.update({
      where: { id, eventId, organizationId },
      data: { closedAt },
    })
  }

  async delete(
    tx: Transaction,
    eventId: string,
    organizationId: string,
    id: string,
  ): Promise<void> {
    await prismaTransaction(tx).eventReserve.delete({ where: { id, eventId, organizationId } })
  }
}
