import { PrismaService } from "@/core/prisma/prisma.service"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { ListedApplication } from "@/modules/overview/domain/application-list"
import { Injectable } from "@nestjs/common"

@Injectable()
export class ApplicationListRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(eventId: string, organizationId: string): Promise<ListedApplication[]> {
    const rows = await this.prisma.application.findMany({
      where: { eventId, organizationId },
      select: {
        number: true,
        id: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        gender: true,
        individualAccommodation: true,
        email: true,
        phone: true,
        submittedAt: true,
        event: { select: { evaluationMode: true } },
        terms: {
          include: {
            term: {
              include: {
                rooms: {
                  select: ROOM_CAPACITY_SELECT,
                },
              },
            },
            payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
            cancellationFee: { select: { amount: true } },
          },
          orderBy: { term: { startsOn: "asc" } },
        },
      },
      orderBy: [{ submittedAt: "desc" }, { number: "desc" }],
    })
    return rows.map(({ event, ...row }) => ({
      ...row,
      evaluationMode: event.evaluationMode,
      terms: row.terms.map(({ status, priceCzk, term, payments, cancellationFee }) => ({
        id: term.id,
        termNumber: term.number,
        name: term.name,
        startsOn: term.startsOn,
        endsOn: term.endsOn,
        roomMode: term.roomMode,
        rooms: term.rooms,
        status,
        priceCzk,
        payments,
        retainedCzk: cancellationFee?.amount ?? 0,
      })),
    }))
  }
}
