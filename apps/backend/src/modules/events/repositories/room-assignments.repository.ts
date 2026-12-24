import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { computeFreeRoomBeds, computeRoomBeds } from "@/modules/applications/domain/capacity"
import { ASSIGNABLE_STATUSES } from "@/modules/applications/domain/evaluation"
import {
  AssignmentOtherTerm,
  AssignmentParticipant,
  AssignmentRoom,
  AssignmentTeamMember,
  RoomMoveOption,
  TermAssignments,
} from "@/modules/events/domain/room-assignment"
import {
  ProposalParticipant,
  ProposalPlacement,
  ProposalSaveState,
  RepeatProposalRoom,
} from "@/modules/events/domain/room-proposal"
import { RoomWarningKind } from "@/modules/events/domain/room-warnings"
import { createRoomWishEvaluator, isWishableStatus } from "@/modules/events/domain/room-wish-status"
import {
  loadRoomWarnings,
  pruneAcknowledgements,
} from "@/modules/events/repositories/room-warnings.queries"
import { LockedRequirementsNotificationsRepository } from "@/modules/notifications/repositories/locked-requirements-notifications.repository"
import { Gender } from "@/shared/domain/gender"
import { AppException } from "@/shared/errors/app.exception"
import { releaseAssignments } from "@/shared/room-assignments/release-assignments"
import { HttpStatus, Injectable } from "@nestjs/common"

export type TermScope = { eventId: string; termId: string; organizationId: string }

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

const otherTermInclude = {
  rooms: { include: { _count: { select: { assignments: true } } } },
} satisfies Prisma.TermInclude

function toOtherTerm(
  other: Prisma.TermGetPayload<{ include: typeof otherTermInclude }>,
): AssignmentOtherTerm {
  return {
    termId: other.id,
    name: other.name,
    startsOn: isoDate(other.startsOn),
    endsOn: isoDate(other.endsOn),
    rooms: other.rooms.map((room) => ({
      id: room.id,
      name: room.name,
      gender: room.gender,
      individual: room.individual,
      isLocked: room.isLocked,
      beds: computeRoomBeds(room),
      freeBeds: computeFreeRoomBeds(room, room._count.assignments),
    })),
  }
}

function toTeamMember(stay: {
  id: string
  teamMemberId: string
  teamMember: { name: string; function: string; gender: Gender }
}): AssignmentTeamMember {
  return {
    teamMemberTermId: stay.id,
    teamMemberId: stay.teamMemberId,
    name: stay.teamMember.name,
    function: stay.teamMember.function,
    gender: stay.teamMember.gender,
  }
}

@Injectable()
export class RoomAssignmentsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly requirementsNotifications: LockedRequirementsNotificationsRepository,
  ) {}

  async find({ eventId, termId, organizationId }: TermScope): Promise<TermAssignments> {
    const term = await this.prisma.term.findFirst({
      where: { id: termId, eventId, organizationId },
      include: {
        rooms: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          include: {
            assignments: {
              orderBy: { createdAt: "asc" },
              include: {
                applicationTerm: { include: { application: true } },
                teamMemberTerm: { include: { teamMember: true } },
              },
            },
          },
        },
      },
    })
    if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")

    const teamWaiting = await this.prisma.teamMemberTerm.findMany({
      where: { termId, organizationId, roomAssignment: null },
      include: { teamMember: true },
      orderBy: [{ teamMember: { name: "asc" } }, { id: "asc" }],
    })

    const waiting = await this.prisma.applicationTerm.findMany({
      where: {
        termId,
        organizationId,
        status: { in: [...ASSIGNABLE_STATUSES] },
        roomAssignment: null,
      },
      include: { application: true },
      orderBy: [{ application: { lastName: "asc" } }, { application: { firstName: "asc" } }],
    })

    // Other terms of the same applications where the same room could be assigned too (AC3).
    const others = await this.prisma.applicationTerm.findMany({
      where: {
        organizationId,
        applicationId: { in: waiting.map((row) => row.applicationId) },
        termId: { not: termId },
        status: { in: [...ASSIGNABLE_STATUSES] },
        roomAssignment: null,
        term: { eventId, cancelledAt: null },
      },
      include: { term: { include: otherTermInclude } },
    })

    const roster = [
      ...term.rooms.flatMap((room) =>
        room.assignments.flatMap(({ applicationTerm }) =>
          applicationTerm ? [{ row: applicationTerm, room }] : [],
        ),
      ),
      ...waiting.map((row) => ({ row, room: null })),
    ]
      .filter(({ row }) => isWishableStatus(row.status))
      .map(({ row, room }) => ({
        applicationTermId: row.id,
        firstName: row.application.firstName,
        lastName: row.application.lastName,
        room: room && { id: room.id, name: room.name },
      }))
    const evaluateWishes = createRoomWishEvaluator(roster)

    const requirementsWarnings = await this.requirementsNotifications.list({
      eventId,
      termId,
      organizationId,
    })
    const toParticipant = (
      row: (typeof waiting)[number],
      room: { id: string; name: string } | null,
      assignment?: { id: string; isLocked: boolean },
    ): AssignmentParticipant => ({
      applicationTermId: row.id,
      applicationId: row.applicationId,
      firstName: row.application.firstName,
      lastName: row.application.lastName,
      isLocked: assignment?.isLocked ?? false,
      requirementsWarning: assignment?.isLocked
        ? (requirementsWarnings.get(assignment.id) ?? null)
        : null,
      birthYear: row.application.birthDate.getUTCFullYear(),
      gender: row.application.gender,
      individualAccommodation: row.application.individualAccommodation,
      accommodationRequest: row.application.individualAccommodation
        ? row.application.accommodationRequest
        : null,
      status: row.status,
      // Individual accommodation has no wishes, even when some were saved before the switch.
      wishes: row.application.individualAccommodation
        ? []
        : evaluateWishes(row.roomWishes, { applicationTermId: row.id, room }),
    })

    const rooms: AssignmentRoom[] = term.rooms.map((room) => ({
      id: room.id,
      name: room.name,
      capacity: room.capacity,
      extraBeds: room.extraBeds,
      beds: computeRoomBeds(room),
      gender: room.gender,
      individual: room.individual,
      isLocked: room.isLocked,
      participants: room.assignments.flatMap((assignment) =>
        assignment.applicationTerm
          ? [toParticipant(assignment.applicationTerm, room, assignment)]
          : [],
      ),
      team: room.assignments.flatMap(({ teamMemberTerm }) =>
        teamMemberTerm ? [toTeamMember(teamMemberTerm)] : [],
      ),
    }))

    const unassigned = waiting.map((row) => ({
      ...toParticipant(row, null),
      alsoInTerms: others
        .filter((other) => other.applicationId === row.applicationId)
        .map(({ term: other }) => toOtherTerm(other)),
    }))

    const { warnings, summary } = await loadRoomWarnings(this.prisma, { termId, organizationId })

    return {
      eventId,
      termId,
      rooms,
      unassigned,
      unassignedTeam: teamWaiting.map(toTeamMember),
      warnings,
      summary,
      roomsPublished: term.roomsPublishedAt !== null,
    }
  }

  async findGroupState(scope: TermScope, roomId: string, tx?: Transaction) {
    const db = tx ? prismaTransaction(tx) : this.prisma
    const { organizationId, eventId, termId } = scope
    const source = await db.room.findFirst({
      where: { id: roomId, termId, organizationId, term: { eventId, organizationId } },
      select: {
        name: true,
        assignments: {
          where: { organizationId },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: {
            applicationTerm: {
              select: {
                applicationId: true,
                application: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
      },
    })
    if (!source) return null
    const participants = source.assignments.flatMap(({ applicationTerm }) =>
      applicationTerm
        ? [{ applicationId: applicationTerm.applicationId, ...applicationTerm.application }]
        : [],
    )
    const eligible = {
      organizationId,
      applicationId: { in: participants.map(({ applicationId }) => applicationId) },
      status: { in: [...ASSIGNABLE_STATUSES] },
    }
    const terms = await db.term.findMany({
      where: {
        id: { not: termId },
        eventId,
        organizationId,
        cancelledAt: null,
        applicationTerms: { some: eligible },
      },
      orderBy: [{ startsOn: "asc" }, { id: "asc" }],
      include: {
        rooms: { ...otherTermInclude.rooms, where: { organizationId } },
        applicationTerms: {
          where: eligible,
          select: {
            id: true,
            applicationId: true,
            roomAssignment: {
              select: {
                isLocked: true,
                room: { select: { id: true, name: true, isLocked: true } },
              },
            },
          },
        },
      },
    })
    return {
      participants,
      terms: terms.map(({ applicationTerms, ...term }) => ({
        ...toOtherTerm(term),
        applications: applicationTerms,
      })),
      roomName: source.name,
    }
  }

  async findMoveOptions(
    { eventId, termId, organizationId }: TermScope,
    applicationTermId: string,
  ): Promise<RoomMoveOption[] | null> {
    const source = await this.prisma.applicationTerm.findFirst({
      where: {
        id: applicationTermId,
        termId,
        organizationId,
        term: { eventId, organizationId },
        application: { eventId, organizationId },
      },
      select: {
        application: {
          select: {
            terms: {
              where: {
                organizationId,
                termId: { not: termId },
                status: { in: [...ASSIGNABLE_STATUSES] },
                term: { eventId, organizationId, cancelledAt: null },
              },
              orderBy: [{ term: { startsOn: "asc" } }, { termId: "asc" }],
              select: {
                term: {
                  include: {
                    rooms: { ...otherTermInclude.rooms, where: { organizationId } },
                  },
                },
                roomAssignment: {
                  select: {
                    isLocked: true,
                    room: { select: { id: true, name: true, isLocked: true } },
                  },
                },
              },
            },
          },
        },
      },
    })
    return (
      source?.application.terms.map(({ term, roomAssignment }) => ({
        ...toOtherTerm(term),
        currentAssignment: roomAssignment,
      })) ?? null
    )
  }

  /** All writes share the event lock with rooms and evaluation, so two organizers never overfill a room. */
  private async write<T>(
    { eventId, termId, organizationId }: TermScope,
    action: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${eventId} AND "organizationId" = ${organizationId} FOR UPDATE`
      const term = await tx.term.findFirst({ where: { id: termId, eventId, organizationId } })
      if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (term.cancelledAt) throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")
      const result = await action(tx)
      await pruneAcknowledgements(tx, { termId, organizationId })
      return result
    })
  }

  async findTerm(scope: TermScope, tx: Transaction) {
    return prismaTransaction(tx).term.findFirst({
      where: { id: scope.termId, eventId: scope.eventId, organizationId: scope.organizationId },
      select: { cancelledAt: true, roomsPublishedAt: true },
    })
  }

  async containsApplications(scope: TermScope, ids: string[], tx: Transaction): Promise<boolean> {
    const count = await prismaTransaction(tx).applicationTerm.count({
      where: {
        id: { in: ids },
        organizationId: scope.organizationId,
        termId: scope.termId,
      },
    })
    return count === ids.length
  }

  async findApplication({ termId, organizationId }: TermScope, id: string, tx: Transaction) {
    return prismaTransaction(tx).applicationTerm.findFirst({
      where: { id, termId, organizationId },
      select: {
        id: true,
        applicationId: true,
        status: true,
        roomAssignment: {
          select: { roomId: true, isLocked: true, room: { select: { id: true, isLocked: true } } },
        },
      },
    })
  }

  async findRoom({ organizationId }: TermScope, id: string, tx: Transaction) {
    return prismaTransaction(tx).room.findFirst({
      where: { id, organizationId },
      select: {
        id: true,
        termId: true,
        name: true,
        capacity: true,
        extraBeds: true,
        isLocked: true,
      },
    })
  }

  async findOtherApplication(
    scope: TermScope,
    applicationId: string,
    termId: string,
    tx: Transaction,
  ) {
    return prismaTransaction(tx).applicationTerm.findFirst({
      where: {
        applicationId,
        termId,
        organizationId: scope.organizationId,
        term: { eventId: scope.eventId },
      },
      select: {
        id: true,
        status: true,
        roomAssignment: {
          select: { roomId: true, isLocked: true, room: { select: { id: true, isLocked: true } } },
        },
        term: {
          select: {
            cancelledAt: true,
            rooms: {
              where: { organizationId: scope.organizationId },
              select: { id: true, name: true, capacity: true, extraBeds: true, isLocked: true },
            },
          },
        },
      },
    })
  }

  countAssigned({ organizationId }: TermScope, roomId: string, tx: Transaction) {
    return prismaTransaction(tx).roomAssignment.count({ where: { roomId, organizationId } })
  }

  async saveAssignment(
    { organizationId }: TermScope,
    applicationTermId: string,
    roomId: string,
    addExtraBed: boolean,
    tx: Transaction,
  ): Promise<void> {
    const db = prismaTransaction(tx)
    if (addExtraBed) {
      await db.room.update({
        where: { id: roomId, organizationId },
        data: { extraBeds: { increment: 1 } },
      })
    }
    await db.roomAssignment.upsert({
      where: { applicationTermId, organizationId },
      create: { organizationId, applicationTermId, roomId },
      update: { roomId },
    })
  }

  async finishAssignmentChange(
    { termId, organizationId }: TermScope,
    tx: Transaction,
  ): Promise<void> {
    await pruneAcknowledgements(prismaTransaction(tx), { termId, organizationId })
  }

  async findProposalInput(
    { eventId, termId, organizationId }: TermScope,
    tx: Transaction,
  ): Promise<{ rooms: RepeatProposalRoom[]; participants: ProposalParticipant[] }> {
    const db = prismaTransaction(tx)
    const rooms = await db.room.findMany({
      where: { termId, organizationId, term: { eventId }, individual: false },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: {
        assignments: {
          where: { organizationId },
          orderBy: { createdAt: "asc" },
          include: { applicationTerm: { include: { application: true } } },
        },
      },
    })
    const waiting = await db.applicationTerm.findMany({
      where: { termId, organizationId, status: "CONFIRMED", roomAssignment: null },
      include: { application: true },
      orderBy: { id: "asc" },
    })
    const toProposalParticipant = (row: (typeof waiting)[number]) => ({
      applicationTermId: row.id,
      firstName: row.application.firstName,
      lastName: row.application.lastName,
      gender: row.application.gender,
      individualAccommodation: row.application.individualAccommodation,
      wishes: row.application.individualAccommodation ? [] : row.roomWishes,
    })
    return {
      rooms: rooms.map((room) => ({
        id: room.id,
        gender: room.gender,
        isLocked: room.isLocked,
        freeBeds: computeFreeRoomBeds(room, room.assignments.length),
        // The team takes beds (`freeBeds` above) but is never moved by a proposal (D-372).
        occupants: room.assignments.flatMap(({ applicationTerm, isLocked }) =>
          applicationTerm
            ? [
                {
                  ...toProposalParticipant(applicationTerm),
                  isConfirmed: applicationTerm.status === "CONFIRMED",
                  isLocked,
                },
              ]
            : [],
        ),
      })),
      participants: waiting.map(toProposalParticipant),
    }
  }

  async findProposalSaveState(
    { termId, organizationId }: TermScope,
    items: ProposalPlacement[],
    tx: Transaction,
  ): Promise<ProposalSaveState> {
    const db = prismaTransaction(tx)
    const applications = await db.applicationTerm.findMany({
      where: { id: { in: items.map((item) => item.applicationTermId) }, termId, organizationId },
      select: {
        id: true,
        status: true,
        application: { select: { gender: true, individualAccommodation: true } },
        roomAssignment: { select: { roomId: true, isLocked: true } },
      },
    })
    const rooms = await db.room.findMany({
      where: {
        id: {
          in: items.flatMap((item) =>
            item.previousRoomId ? [item.roomId, item.previousRoomId] : [item.roomId],
          ),
        },
        organizationId,
      },
      select: {
        id: true,
        termId: true,
        capacity: true,
        extraBeds: true,
        gender: true,
        individual: true,
        isLocked: true,
        _count: { select: { assignments: true } },
        assignments: {
          where: {
            organizationId,
            applicationTerm: { application: { individualAccommodation: true } },
          },
          select: { id: true },
          take: 1,
        },
      },
    })
    return {
      applications,
      rooms: rooms.map(({ _count, assignments, ...room }) => ({
        ...room,
        assignedCount: _count.assignments,
        hasIndividualOccupant: assignments.length > 0,
      })),
    }
  }

  async saveProposal(
    { organizationId }: TermScope,
    items: ProposalPlacement[],
    tx: Transaction,
  ): Promise<void> {
    const db = prismaTransaction(tx)
    for (const item of items.filter((item) => item.previousRoomId)) {
      await db.roomAssignment.update({
        where: { applicationTermId: item.applicationTermId, organizationId },
        data: { roomId: item.roomId },
      })
    }
    await db.roomAssignment.createMany({
      data: items
        .filter((item) => !item.previousRoomId)
        .map((item) => ({
          organizationId,
          applicationTermId: item.applicationTermId,
          roomId: item.roomId,
        })),
    })
  }

  async setLocked(
    { termId, organizationId }: TermScope,
    applicationTermId: string,
    roomId: string,
    isLocked: boolean,
    tx: Transaction,
  ): Promise<void> {
    await prismaTransaction(tx).roomAssignment.updateMany({
      where: { applicationTermId, roomId, organizationId, applicationTerm: { termId } },
      data: { isLocked },
    })
  }

  async removeAssignment(applicationTermId: string, tx: Transaction): Promise<void> {
    await releaseAssignments(prismaTransaction(tx), { applicationTermId })
  }

  /**
   * Knowingly confirms a warning that holds right now, with a note; confirming it again replaces the
   * note. Every kind of warning of the term can be confirmed, a foreign room or application is 403.
   */
  async acknowledge(
    scope: TermScope,
    input: {
      kind: RoomWarningKind
      roomId: string | null
      applicationTermId: string | null
      note: string
    },
    organizerName: string,
  ): Promise<void> {
    const { termId, organizationId } = scope
    await this.write(scope, async (tx) => {
      const subject = input.roomId
        ? await tx.room.findFirst({ where: { id: input.roomId, organizationId } })
        : input.applicationTermId
          ? await tx.applicationTerm.findFirst({
              where: { id: input.applicationTermId, organizationId },
            })
          : null
      if (!subject) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      const { warnings } = await loadRoomWarnings(tx, { termId, organizationId })
      const holds = warnings.some(
        (warning) =>
          warning.kind === input.kind &&
          warning.roomId === input.roomId &&
          warning.applicationTermId === input.applicationTermId,
      )
      if (!holds) throw new AppException(HttpStatus.CONFLICT, "ROOM_WARNING_NOT_FOUND")
      const where = {
        termId,
        organizationId,
        kind: input.kind,
        roomId: input.roomId,
        applicationTermId: input.applicationTermId,
      }
      const existing = await tx.roomWarningAcknowledgement.findFirst({ where })
      const data = { note: input.note, acknowledgedByName: organizerName, createdAt: new Date() }
      if (existing) {
        await tx.roomWarningAcknowledgement.update({ where: { id: existing.id }, data })
      } else {
        await tx.roomWarningAcknowledgement.create({ data: { ...where, ...data } })
      }
    })
  }
}
