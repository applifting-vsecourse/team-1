import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { ApplicationScope, OrganizerEditor } from "@/modules/applications/domain/application-scope"
import { isEditWindowOpen, isTermEditable } from "@/modules/applications/domain/edit-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  logOrganizerEdit,
  logOrganizerEdits,
} from "@/modules/applications/repositories/application-edit-log"
import { NewNotification } from "@/modules/notifications/domain/notification"
import { NotificationsRepository } from "@/modules/notifications/repositories/notifications.repository"
import {
  absentFromRide,
  ApplicationTransport,
  EventTransport,
  exceededInTerm,
  fullName,
  StayChange,
  stayChangesForTerm,
  TermInfo,
  TermStay,
  TermTransportCandidate,
  TermTransportCandidates,
  TransportAssignmentOption,
  TransportInput,
  TransportKind,
  TransportOption,
  TransportParticipants,
  transportReportStatus,
} from "@/modules/transport/domain/transport"
import { TransportRemoval } from "@/modules/transport/domain/transport-removal"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"

type Scope = { eventId: string; organizationId: string }

/** The history says "own transport" with this token, the screen translates it. */
export const OWN_TRANSPORT = "@own"

const historyLabel = (transport: { kind: TransportKind; name: string } | null) =>
  transport === null ? null : transport.kind === "OWN" ? OWN_TRANSPORT : transport.name

const isoDay = (date: Date): string => date.toISOString().slice(0, 10)
const termInfo = (term: {
  id: string
  name: string | null
  startsOn: Date
  endsOn: Date
}): TermInfo => ({
  termId: term.id,
  termName: term.name,
  startsOn: isoDay(term.startsOn),
  endsOn: isoDay(term.endsOn),
})

// A participant takes part in a term unless the application in it or the term itself is cancelled
// (cancelling a term leaves the status of the applications in it).
function isPrismaError(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code
}

const activeTerm = { cancelledAt: null }
const taking = { status: { not: "CANCELLED" as const }, term: activeTerm }

// Rides by departure, own transport last.
const transportOrder = [
  { kind: "asc" as const },
  { departureAt: "asc" as const },
  { id: "asc" as const },
]

const option = (transport: {
  id: string
  kind: TransportKind
  name: string
  departurePlace: string | null
  departureAt: Date | null
  instructions: string | null
}): TransportOption => ({
  id: transport.id,
  kind: transport.kind,
  name: transport.name,
  departurePlace: transport.departurePlace,
  departureAt: transport.departureAt,
  instructions: transport.instructions,
})

/** The only place of transport (US-65) that touches the database. */
@Injectable()
export class TransportRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsRepository,
  ) {}

  async list({ eventId, organizationId }: Scope): Promise<EventTransport> {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, organizationId },
      select: { name: true },
    })
    if (!event) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const today = todayInPrague(new Date())
    const [terms, chosen] = await Promise.all([
      this.prisma.term.findMany({
        where: { eventId, organizationId, cancelledAt: null },
        orderBy: [{ startsOn: "asc" }, { number: "asc" }],
        include: { transports: { orderBy: transportOrder } },
      }),
      this.prisma.applicationTerm.groupBy({
        by: ["transportId"],
        where: {
          organizationId,
          transportId: { not: null },
          ...taking,
          term: { eventId, ...activeTerm },
        },
        _count: { _all: true },
      }),
    ])
    const chosenBy = new Map(chosen.map((row) => [row.transportId, row._count._all]))
    return {
      eventName: event.name,
      terms: terms.map((term) => {
        const exceededBy = (capacity: number | null, taken: number) =>
          exceededInTerm(capacity, taken, term.endsOn, today)
        return {
          ...termInfo(term),
          transports: term.transports.map((transport) => {
            const participantsCount = chosenBy.get(transport.id) ?? 0
            return {
              ...option(transport),
              capacity: transport.capacity,
              exceededBy: exceededBy(transport.capacity, participantsCount),
              exceededByNextChoice: exceededBy(transport.capacity, participantsCount + 1),
              participantsCount,
            }
          }),
        }
      }),
    }
  }

  /**
   * Confirmed and archived applications in the given active terms of the event, with their choice.
   * The phone is read only for the printed list.
   */
  private async termStays({ eventId, organizationId }: Scope, termId: string): Promise<TermStay[]> {
    const rows = await this.prisma.applicationTerm.findMany({
      where: {
        organizationId,
        termId,
        term: { eventId, ...activeTerm },
        application: { eventId, organizationId },
        status: { in: ["CONFIRMED", "ARCHIVED"] },
      },
      select: {
        applicationId: true,
        status: true,
        lateArrivalAt: true,
        earlyDepartureAt: true,
        application: { select: { firstName: true, lastName: true, phone: true } },
        transport: { select: { kind: true } },
      },
    })
    return rows.map(({ transport, ...row }) => ({ ...row, chosenKind: transport?.kind ?? null }))
  }

  async termParticipants(
    { eventId, organizationId }: Scope,
    termId: string,
    tx?: Transaction,
    applicationIds?: string[],
  ): Promise<TermTransportCandidates | null> {
    const db = tx ? prismaTransaction(tx) : this.prisma
    const term = await db.term.findFirst({
      where: { id: termId, eventId, organizationId, ...activeTerm },
      select: {
        endsOn: true,
        applicationTerms: {
          where: {
            organizationId,
            application: { eventId, organizationId },
            status: { in: ["CONFIRMED", "ARCHIVED"] },
            ...(applicationIds ? { applicationId: { in: applicationIds } } : {}),
          },
          orderBy: [{ application: { lastName: "asc" } }, { application: { firstName: "asc" } }],
          select: {
            applicationId: true,
            status: true,
            transportId: true,
            application: { select: { firstName: true, lastName: true } },
            transport: { select: { kind: true, name: true } },
          },
        },
      },
    })
    if (!term) return null
    return {
      endsOn: term.endsOn,
      participants: term.applicationTerms.map(({ application, ...row }) => ({
        ...row,
        name: fullName(application.firstName, application.lastName),
      })),
    }
  }

  async termTransport(
    { organizationId }: Scope,
    termId: string,
    id: string,
    tx?: Transaction,
  ): Promise<TransportAssignmentOption | null> {
    const db = tx ? prismaTransaction(tx) : this.prisma
    return db.transport.findFirst({
      where: { id, termId, organizationId },
      select: { id: true, kind: true, name: true, capacity: true },
    })
  }

  async countTermTransportChoices(
    { eventId, organizationId }: Scope,
    termId: string,
    transportId: string,
  ) {
    return this.prisma.applicationTerm.count({
      where: {
        organizationId,
        termId,
        transportId,
        ...taking,
        term: { eventId, organizationId, ...activeTerm },
      },
    })
  }

  async assignTermTransport(
    { eventId, organizationId }: Scope,
    termId: string,
    chosen: TransportAssignmentOption,
    candidates: TermTransportCandidate[],
    changes: TermTransportCandidate[],
    today: Date,
    editor: OrganizerEditor,
    tx: Transaction,
  ): Promise<boolean> {
    if (changes.length === 0) return true
    const db = prismaTransaction(tx)
    try {
      // The old application-detail and participant writers do not take the event lock.
      // Compare the previous choices so a concurrent write cannot corrupt the audit history.
      const { count } = await db.applicationTerm.updateMany({
        where: {
          organizationId,
          termId,
          term: { eventId, organizationId, ...activeTerm, endsOn: { gte: today } },
          application: { eventId, organizationId },
          status: "CONFIRMED",
          OR: candidates.map(({ applicationId, transportId }) => ({ applicationId, transportId })),
        },
        data: { transportId: chosen.id },
      })
      if (count !== candidates.length) return false
      await logOrganizerEdits(
        db,
        changes.map(({ applicationId, transport }) => ({
          organizationId,
          applicationId,
          editor,
          field: "transport",
          termId,
          from: historyLabel(transport),
          to: historyLabel(chosen),
        })),
      )
      return true
    } catch (error) {
      // The connection can be deleted while the transaction is in progress.
      if (isPrismaError(error, "P2003")) return false
      throw error
    }
  }

  async stayChanges({ eventId, organizationId }: Scope, termId: string): Promise<StayChange[]> {
    const today = todayInPrague(new Date())
    const term = await this.prisma.term.findFirst({
      where: { id: termId, eventId, organizationId, cancelledAt: null },
      select: {
        endsOn: true,
        applicationTerms: {
          where: {
            organizationId,
            application: { eventId, organizationId },
            status: { in: ["CONFIRMED", "ARCHIVED"] },
            OR: [{ lateArrivalAt: { not: null } }, { earlyDepartureAt: { not: null } }],
          },
          select: {
            applicationId: true,
            status: true,
            lateArrivalAt: true,
            earlyDepartureAt: true,
            application: { select: { firstName: true, lastName: true } },
          },
        },
      },
    })
    if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")

    return stayChangesForTerm(term.applicationTerms, term.endsOn, today)
  }

  /** The term of the event for validating a new transport; `null` when it is not the event's. */
  async findTerm(
    { eventId, organizationId }: Scope,
    termId: string,
  ): Promise<{ endsOn: string; isCancelled: boolean } | null> {
    const term = await this.prisma.term.findFirst({
      where: { id: termId, eventId, organizationId },
    })
    return term ? { endsOn: isoDay(term.endsOn), isCancelled: term.cancelledAt !== null } : null
  }

  /** The term a transport belongs to; `null` when it is not the event's. */
  async termOfTransport(
    { eventId, organizationId }: Scope,
    id: string,
  ): Promise<{
    termId: string
    kind: TransportKind
    endsOn: string
    isCancelled: boolean
  } | null> {
    const transport = await this.prisma.transport.findFirst({
      where: { id, organizationId, term: { eventId } },
      include: { term: true },
    })
    return transport
      ? {
          termId: transport.termId,
          kind: transport.kind,
          endsOn: isoDay(transport.term.endsOn),
          isCancelled: transport.term.cancelledAt !== null,
        }
      : null
  }

  async create(
    { organizationId }: Scope,
    termId: string,
    kind: TransportKind,
    input: TransportInput,
  ): Promise<void> {
    try {
      await this.prisma.transport.create({ data: { ...input, kind, termId, organizationId } })
    } catch (error) {
      // Two organizers adding own transport at once: the partial unique index lets one through.
      if (isPrismaError(error, "P2002")) {
        throw new AppException(HttpStatus.CONFLICT, "TRANSPORT_OWN_EXISTS")
      }
      throw error
    }
  }

  async hasOwn({ organizationId }: Scope, termId: string): Promise<boolean> {
    return (
      (await this.prisma.transport.count({ where: { termId, organizationId, kind: "OWN" } })) > 0
    )
  }

  async update({ organizationId }: Scope, id: string, input: TransportInput): Promise<void> {
    await this.prisma.transport.updateMany({ where: { id, organizationId }, data: input })
  }

  async lockForRemoval(
    tx: Transaction,
    { organizationId, eventId }: Scope,
    id: string,
  ): Promise<TransportRemoval | null> {
    const db = prismaTransaction(tx)
    // The FK blocks new choices while the transport is locked. Lock existing choices too:
    // switching to another ride would otherwise leave a recipient in the snapshot.
    await db.$queryRaw`SELECT id FROM transport
      WHERE id = ${id} AND "organizationId" = ${organizationId} FOR UPDATE`
    await db.$queryRaw`SELECT id FROM application_term
      WHERE "transportId" = ${id} AND "organizationId" = ${organizationId} FOR UPDATE`
    const ride = await db.transport.findFirst({
      where: { id, organizationId, term: { eventId, organizationId } },
      select: {
        name: true,
        kind: true,
        departurePlace: true,
        departureAt: true,
        term: {
          select: {
            id: true,
            number: true,
            name: true,
            startsOn: true,
            endsOn: true,
            event: { select: { name: true } },
          },
        },
      },
    })
    if (!ride) return null
    const parallelTerm = await db.term.findFirst({
      where: {
        organizationId,
        eventId,
        id: { not: ride.term.id },
        startsOn: ride.term.startsOn,
        endsOn: ride.term.endsOn,
      },
      select: { id: true },
    })
    // A namesake on the same account may have chosen another ride, or none yet.
    const termParticipants = await db.applicationTerm.findMany({
      where: {
        organizationId,
        termId: ride.term.id,
        ...taking,
        application: { eventId, organizationId },
      },
      select: {
        transportId: true,
        application: {
          select: { id: true, number: true, userId: true, firstName: true, lastName: true },
        },
      },
    })
    return {
      id,
      kind: ride.kind,
      name: ride.name,
      departurePlace: ride.departurePlace,
      departureAt: ride.departureAt,
      eventName: ride.term.event.name,
      ...termInfo(ride.term),
      termNumber: ride.term.number,
      hasSameDatesAsAnotherTerm: parallelTerm !== null,
      termParticipants: termParticipants.map(({ application, transportId }) => ({
        transportId,
        applicationId: application.id,
        applicationNumber: application.number,
        userId: application.userId,
        name: fullName(application.firstName, application.lastName),
      })),
    }
  }

  async remove(
    tx: Transaction,
    { organizationId }: Scope,
    id: string,
    notices: (NewNotification | null)[],
  ): Promise<void> {
    const db = prismaTransaction(tx)
    await db.transport.delete({ where: { id, organizationId } })
    await this.notifications.createMany(db, notices)
  }

  async participants(
    { eventId, organizationId }: Scope,
    transportId: string,
    forPrint = false,
  ): Promise<TransportParticipants> {
    const transport = await this.prisma.transport.findFirst({
      where: { id: transportId, organizationId, term: { eventId } },
      include: { term: true },
    })
    if (!transport) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const today = todayInPrague(new Date())
    // Only the printed list has the people who will not be on the ride; the page does not show them.
    const stays = forPrint
      ? await this.termStays({ eventId, organizationId }, transport.termId)
      : []
    const rows = await this.prisma.applicationTerm.findMany({
      where: {
        termId: transport.termId,
        organizationId,
        transportId: transport.id,
        term: activeTerm,
        status: forPrint ? transportReportStatus(transport.term.endsOn, today) : taking.status,
      },
      orderBy: [{ application: { lastName: "asc" } }, { application: { firstName: "asc" } }],
      select: {
        application: {
          select: { id: true, firstName: true, lastName: true, email: true, phone: true },
        },
      },
    })
    // The same people as on the card of the ride, also when the printed list shows only some of them.
    const taken =
      transport.capacity === null
        ? 0
        : await this.prisma.applicationTerm.count({
            where: {
              organizationId,
              transportId: transport.id,
              ...taking,
              term: { eventId, ...activeTerm },
            },
          })
    return {
      ...termInfo(transport.term),
      name: transport.name,
      kind: transport.kind,
      capacity: transport.capacity,
      taken,
      exceededBy: exceededInTerm(transport.capacity, taken, transport.term.endsOn, today),
      absent: absentFromRide(transport, stays, transport.term, today),
      participants: rows.map(({ application }) => ({
        applicationId: application.id,
        name: fullName(application.firstName, application.lastName),
        email: application.email,
        phone: application.phone,
      })),
    }
  }

  /** `null` when the application is outside `scope` (the participant's own or the organization's). */
  async ofApplication(
    scope: ApplicationScope,
    applicationId: string,
  ): Promise<ApplicationTransport | null> {
    const application = await this.prisma.application.findFirst({
      where: { id: applicationId, ...scope },
      include: {
        event: { select: { name: true } },
        terms: {
          where: taking,
          orderBy: { term: { startsOn: "asc" } },
          include: {
            term: { include: { transports: { orderBy: transportOrder } } },
          },
        },
      },
    })
    if (!application) return null
    const today = todayInPrague(new Date())
    return {
      participantName: fullName(application.firstName, application.lastName),
      eventName: application.event.name,
      terms: application.terms.map(({ term, status, transportId }) => ({
        ...termInfo(term),
        status,
        selectedTransportId: transportId,
        isEditable: isTermEditable({ status, endsOn: term.endsOn }, today),
        options: term.transports.map(option),
      })),
    }
  }

  /**
   * The choice of one term, with the rules of both roles (D-191): the term is active for the
   * application, still within the edit window (D-192) and the transport is on offer in the term.
   * An organizer's choice is written to the history of the application.
   */
  async choose(
    scope: ApplicationScope,
    applicationId: string,
    termId: string,
    transportId: string,
    editor?: OrganizerEditor,
  ): Promise<"OK" | "NOT_FOUND" | "CLOSED"> {
    const row = await this.prisma.applicationTerm.findFirst({
      where: { applicationId, termId, application: scope, ...taking },
      select: {
        id: true,
        organizationId: true,
        transport: { select: { kind: true, name: true } },
        term: { select: { endsOn: true } },
      },
    })
    if (!row) return "NOT_FOUND"
    const chosen = await this.prisma.transport.findFirst({ where: { id: transportId, termId } })
    if (!chosen) return "NOT_FOUND"
    if (!isEditWindowOpen(row.term.endsOn, todayInPrague(new Date()))) return "CLOSED"
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.applicationTerm.update({ where: { id: row.id }, data: { transportId } })
        if (editor) {
          await logOrganizerEdit(tx, {
            organizationId: row.organizationId,
            applicationId,
            editor,
            field: "transport",
            termId,
            from: historyLabel(row.transport),
            to: historyLabel(chosen),
          })
        }
      })
    } catch (error) {
      // The organizer deleted the transport between the check and the save.
      if (isPrismaError(error, "P2003")) {
        throw new AppException(HttpStatus.CONFLICT, "TRANSPORT_UNAVAILABLE")
      }
      throw error
    }
    return "OK"
  }
}
