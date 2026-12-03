import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { computeTotalBeds } from "@/modules/applications/domain/capacity"
import { MAX_TERM_NUMBER } from "@/modules/applications/domain/variable-symbol"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { EventTerm, TermInput } from "@/modules/events/domain/event-term"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"

const include = {
  applicationTerms: { select: { status: true } },
  rooms: { select: ROOM_CAPACITY_SELECT },
} as const

type TermRow = Prisma.TermGetPayload<{ include: typeof include }>

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

function toTerm(row: TermRow): EventTerm {
  return {
    id: row.id,
    eventId: row.eventId,
    name: row.name,
    startsOn: isoDate(row.startsOn),
    endsOn: isoDate(row.endsOn),
    priceCzk: row.priceCzk,
    roomMode: row.roomMode,
    roomCount: row.rooms.length,
    capacity: computeTotalBeds(row.rooms),
    confirmedCount: row.applicationTerms.filter(({ status }) => status === "CONFIRMED").length,
    waitlistedCount: row.applicationTerms.filter(({ status }) => status === "WAITLISTED").length,
    toEvaluateCount: row.applicationTerms.filter(({ status }) => status === "TO_EVALUATE").length,
    cancelledAt: row.cancelledAt,
    cancelReason: row.cancelReason,
  }
}

@Injectable()
export class TermsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEvent(eventId: string): Promise<EventTerm[]> {
    const rows = await this.prisma.term.findMany({ where: { eventId }, include })
    return rows.map(toTerm)
  }

  async findById(termId: string): Promise<EventTerm | null> {
    const row = await this.prisma.term.findUnique({ where: { id: termId }, include })
    return row ? toTerm(row) : null
  }

  async create(organizationId: string, eventId: string, input: TermInput): Promise<EventTerm> {
    // The event row is locked so two concurrent creates cannot take the same number.
    const row = await this.prisma.$transaction(async (tx) => {
      await this.lockEvent(tx, organizationId, eventId)
      const number = await this.nextNumber(tx, eventId, 1)
      return tx.term.create({
        data: { organizationId, eventId, number, ...this.toData(input) },
        include,
      })
    })
    return toTerm(row)
  }

  async createSeries(organizationId: string, eventId: string, inputs: TermInput[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockEvent(tx, organizationId, eventId)
      const firstNumber = await this.nextNumber(tx, eventId, inputs.length)
      await tx.term.createMany({
        data: inputs.map((input, index) => ({
          organizationId,
          eventId,
          number: firstNumber + index,
          ...this.toData(input),
        })),
      })
    })
  }

  async duplicate(
    organizationId: string,
    eventId: string,
    termId: string,
    input: TermInput,
    includeExtraBeds: boolean,
  ): Promise<EventTerm> {
    const row = await this.prisma.$transaction(async (tx) => {
      await this.lockEvent(tx, organizationId, eventId)
      const source = await tx.term.findFirst({
        where: { id: termId, organizationId, eventId },
        select: {
          cancelledAt: true,
          roomMode: true,
          rooms: {
            select: { name: true, capacity: true, gender: true, individual: true, extraBeds: true },
          },
        },
      })
      if (!source) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (source.cancelledAt) throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")

      const number = await this.nextNumber(tx, eventId, 1)
      return tx.term.create({
        data: {
          organizationId,
          eventId,
          number,
          ...this.toData(input),
          roomMode: source.roomMode,
          rooms: {
            createMany: {
              data: source.rooms.map((room) => ({
                ...room,
                organizationId,
                extraBeds: includeExtraBeds ? room.extraBeds : 0,
              })),
            },
          },
        },
        include,
      })
    })
    return toTerm(row)
  }

  async updatePrices(
    organizationId: string,
    eventId: string,
    termIds: string[],
    priceCzk: number,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockEvent(tx, organizationId, eventId)
      const where = { id: { in: termIds }, organizationId, eventId }
      const terms = await tx.term.findMany({ where, select: { cancelledAt: true } })
      if (terms.length !== termIds.length) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (terms.some((term) => term.cancelledAt)) {
        throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")
      }
      // Evaluated applications carry their own price snapshot (D-015).
      await tx.term.updateMany({ where, data: { priceCzk } })
    })
  }

  async update(termId: string, input: TermInput): Promise<EventTerm> {
    const row = await this.prisma.term.update({
      where: { id: termId },
      data: this.toData(input),
      include,
    })
    return toTerm(row)
  }

  private async lockEvent(tx: Prisma.TransactionClient, organizationId: string, eventId: string) {
    const rows = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM event WHERE id = ${eventId} AND "organizationId" = ${organizationId} FOR UPDATE`
    if (rows.length === 0) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
  }

  private async nextNumber(tx: Prisma.TransactionClient, eventId: string, count: number) {
    const { _max } = await tx.term.aggregate({ where: { eventId }, _max: { number: true } })
    const lastNumber = _max.number ?? 0
    if (lastNumber + count > MAX_TERM_NUMBER) {
      throw new AppException(HttpStatus.CONFLICT, "TERM_LIMIT_REACHED")
    }
    return lastNumber + 1
  }

  private toData(input: TermInput) {
    return {
      name: input.name,
      startsOn: new Date(input.startsOn),
      endsOn: new Date(input.endsOn),
      priceCzk: input.priceCzk,
    }
  }
}
