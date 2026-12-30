import { PrismaService } from "@/core/prisma/prisma.service"
import { Reserve } from "@/modules/economics/domain/reserve"
import { lockedByEvent } from "@/modules/economics/repositories/cost-items.repository"
import { Injectable } from "@nestjs/common"

const select = { id: true, amount: true, closedAt: true } as const

@Injectable()
export class ReserveRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEvent(eventId: string, organizationId: string): Promise<Reserve | null> {
    return this.prisma.eventReserve.findFirst({ where: { eventId, organizationId }, select })
  }

  /**
   * Sets the amount of the reserve, creating it when the event has none.
   *
   * @returns "CLOSED" when the reserve is closed (it has to be reopened first).
   */
  save(eventId: string, organizationId: string, amount: number): Promise<Reserve | "CLOSED"> {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      const current = await tx.eventReserve.findFirst({
        where: { eventId, organizationId },
        select,
      })
      if (current?.closedAt) return "CLOSED"
      if (!current)
        return tx.eventReserve.create({ data: { eventId, organizationId, amount }, select })
      return tx.eventReserve.update({ where: { id: current.id }, data: { amount }, select })
    })
  }

  /**
   * Closes the reserve, or reopens it; doing it twice changes nothing. Takes the lock of the
   * expenses, so none is drawn while it is being closed.
   *
   * @returns false when the event has no reserve.
   */
  setClosed(eventId: string, organizationId: string, closed: boolean): Promise<boolean> {
    return lockedByEvent(this.prisma, eventId, async (tx) => {
      const current = await tx.eventReserve.findFirst({
        where: { eventId, organizationId },
        select,
      })
      if (!current) return false
      if (Boolean(current.closedAt) !== closed)
        await tx.eventReserve.update({
          where: { id: current.id },
          data: { closedAt: closed ? new Date() : null },
        })
      return true
    })
  }
}
