import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { computeTeamOccupancy, computeTotalBeds } from "@/modules/applications/domain/capacity"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { EventTerm, TermInput } from "@/modules/events/domain/event-term"
import {
  NumberedTermInput,
  TermDuplicationSource,
  TermRoomSetup,
} from "@/modules/events/domain/term-batch"
import { Injectable } from "@nestjs/common"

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
    paymentDueOn: row.paymentDueOn && isoDate(row.paymentDueOn),
    priceCzk: row.priceCzk,
    roomMode: row.roomMode,
    roomCount: row.rooms.length,
    capacity: computeTotalBeds(row.rooms),
    confirmedCount: row.applicationTerms.filter(({ status }) => status === "CONFIRMED").length,
    teamCount: computeTeamOccupancy(row.rooms).total,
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

  /** The current mode and highest term number, zero if the event has no terms. */
  async findCreationContext(tx: Transaction, organizationId: string, eventId: string) {
    const event = await prismaTransaction(tx).event.findFirst({
      where: { id: eventId, organizationId },
      select: {
        isPaymentDateFixed: true,
        terms: {
          where: { organizationId },
          orderBy: { number: "desc" },
          take: 1,
          select: { number: true },
        },
      },
    })
    return (
      event && {
        lastNumber: event.terms[0]?.number ?? 0,
        isPaymentDateFixed: event.isPaymentDateFixed,
      }
    )
  }

  async create(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    input: NumberedTermInput,
    roomSetup?: TermRoomSetup,
  ): Promise<EventTerm> {
    const row = await prismaTransaction(tx).term.create({
      data: {
        organizationId,
        eventId,
        number: input.number,
        ...this.toData(input),
        paymentDueOn: input.paymentDueOn && new Date(input.paymentDueOn),
        roomMode: roomSetup?.roomMode,
        rooms: roomSetup && {
          createMany: { data: roomSetup.rooms.map((room) => ({ ...room, organizationId })) },
        },
      },
      include,
    })
    return toTerm(row)
  }

  async createSeries(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    inputs: NumberedTermInput[],
  ): Promise<void> {
    await prismaTransaction(tx).term.createMany({
      data: inputs.map((input) => ({
        organizationId,
        eventId,
        number: input.number,
        ...this.toData(input),
        paymentDueOn: input.paymentDueOn && new Date(input.paymentDueOn),
      })),
    })
  }

  findDuplicationSource(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    termId: string,
  ): Promise<TermDuplicationSource | null> {
    return prismaTransaction(tx).term.findFirst({
      where: { id: termId, organizationId, eventId },
      select: {
        cancelledAt: true,
        roomMode: true,
        rooms: {
          where: { organizationId },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { name: true, capacity: true, gender: true, individual: true, extraBeds: true },
        },
      },
    })
  }

  findPriceSelection(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    termIds: string[],
  ): Promise<Pick<EventTerm, "cancelledAt">[]> {
    return prismaTransaction(tx).term.findMany({
      where: { id: { in: termIds }, organizationId, eventId },
      select: { cancelledAt: true },
    })
  }

  async updatePrices(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    termIds: string[],
    priceCzk: number,
  ): Promise<void> {
    await prismaTransaction(tx).term.updateMany({
      where: { id: { in: termIds }, organizationId, eventId },
      data: { priceCzk },
    })
  }

  async findForUpdate(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    termId: string,
  ): Promise<
    | (Pick<EventTerm, "startsOn" | "endsOn" | "cancelledAt" | "paymentDueOn"> & {
        isPaymentDateFixed: boolean
      })
    | null
  > {
    const term = await prismaTransaction(tx).term.findUnique({
      where: { id: termId, organizationId, eventId },
      select: {
        startsOn: true,
        endsOn: true,
        cancelledAt: true,
        paymentDueOn: true,
        event: { select: { isPaymentDateFixed: true } },
      },
    })
    return (
      term && {
        cancelledAt: term.cancelledAt,
        isPaymentDateFixed: term.event.isPaymentDateFixed,
        paymentDueOn: term.paymentDueOn && isoDate(term.paymentDueOn),
        startsOn: isoDate(term.startsOn),
        endsOn: isoDate(term.endsOn),
      }
    )
  }

  async update(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    termId: string,
    input: TermInput,
    change?: { previousDueOn: string | null; paymentDueOn: string },
  ): Promise<EventTerm> {
    const row = await prismaTransaction(tx).term.update({
      where: { id: termId, organizationId, eventId },
      data: {
        ...this.toData(input),
        ...(change && {
          paymentDueOn: new Date(change.paymentDueOn),
          paymentDateChanges: {
            create: {
              previousDueOn: change.previousDueOn && new Date(change.previousDueOn),
              changedAt: new Date(),
            },
          },
        }),
      },
      include,
    })
    return toTerm(row)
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
