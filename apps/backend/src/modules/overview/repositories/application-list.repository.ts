import { PrismaService } from "@/core/prisma/prisma.service"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { DOCUMENT_TERM_STATUSES, documentProgress } from "@/modules/documents/domain/document"
import { ListedApplication } from "@/modules/overview/domain/application-list"
import { Injectable } from "@nestjs/common"

@Injectable()
export class ApplicationListRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The earliest deadline of a required document that has not passed yet; `null` without one. */
  async nearestDocumentDue(eventId: string, today: Date): Promise<string | null> {
    const next = await this.prisma.eventDocument.findFirst({
      where: { eventId, dueDate: { gte: today } },
      orderBy: { dueDate: "asc" },
      select: { dueDate: true },
    })
    return next?.dueDate?.toISOString().slice(0, 10) ?? null
  }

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
        event: {
          select: {
            evaluationMode: true,
            documentsLogisticsEnabled: true,
            documents: { select: { id: true } },
          },
        },
        documents: { select: { eventDocumentId: true, paperSubmittedAt: true, status: true } },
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
    return rows.map(({ event, documents, ...row }) => ({
      ...row,
      evaluationMode: event.evaluationMode,
      missingDocumentCount:
        event.documentsLogisticsEnabled &&
        row.terms.some(
          ({ status, term }) =>
            term.cancelledAt === null &&
            (DOCUMENT_TERM_STATUSES as readonly string[]).includes(status),
        )
          ? event.documents.filter(
              ({ id }) =>
                documentProgress(
                  documents.find((handedIn) => handedIn.eventDocumentId === id) ?? {
                    paperSubmittedAt: null,
                    status: null,
                  },
                ) !== "HANDED_IN",
            ).length
          : 0,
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
