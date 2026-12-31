import { PrismaService } from "@/core/prisma/prisma.service"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import {
  missingDocumentCount,
  nearestOwedDue,
  owesDocuments,
} from "@/modules/documents/domain/document"
import { ListedApplication } from "@/modules/overview/domain/application-list"
import { Injectable } from "@nestjs/common"

@Injectable()
export class ApplicationListRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The earliest deadline of a document that a confirmed application still owes, passed or not. */
  async nearestDocumentDue(eventId: string): Promise<string | null> {
    const [documents, applications] = await Promise.all([
      this.prisma.eventDocument.findMany({
        where: { eventId },
        select: { id: true, dueDate: true },
      }),
      this.prisma.application.findMany({
        where: { eventId, event: { documentsLogisticsEnabled: true } },
        select: {
          terms: { select: { status: true, term: { select: { cancelledAt: true } } } },
          documents: { select: { eventDocumentId: true, paperSubmittedAt: true, status: true } },
        },
      }),
    ])
    const owing = applications
      .filter(({ terms }) =>
        owesDocuments(terms.map(({ status, term }) => ({ status, cancelledAt: term.cancelledAt }))),
      )
      .map(({ documents: handIns }) => handIns)
    return nearestOwedDue(documents, owing)?.toISOString().slice(0, 10) ?? null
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
      missingDocumentCount: missingDocumentCount(
        event.documents.map(({ id }) => id),
        documents,
        event.documentsLogisticsEnabled &&
          owesDocuments(
            row.terms.map(({ status, term }) => ({ status, cancelledAt: term.cancelledAt })),
          ),
      ),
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
