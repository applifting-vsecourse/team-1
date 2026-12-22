import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { RoomCapacity } from "@/modules/applications/domain/capacity"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { pruneAcknowledgements } from "@/modules/events/repositories/room-warnings.queries"
import type { Team, TeamMember } from "@/modules/team/domain/team"
import type { TeamMemberData, TeamMemberEvent } from "@/modules/team/domain/team-member"
import { Gender } from "@/shared/domain/gender"
import { Injectable } from "@nestjs/common"

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

const memberInclude = {
  mealOptions: { select: { id: true } },
  terms: {
    select: {
      id: true,
      termId: true,
      roomAssignment: { select: { room: { select: { id: true, name: true } } } },
    },
  },
} satisfies Prisma.TeamMemberInclude

function toMember(row: Prisma.TeamMemberGetPayload<{ include: typeof memberInclude }>): TeamMember {
  return {
    id: row.id,
    name: row.name,
    function: row.function,
    email: row.email,
    phone: row.phone,
    gender: row.gender,
    mealOptionIds: row.mealOptions.map(({ id }) => id),
    allergies: row.allergies,
    terms: row.terms.map((stay) => ({
      teamMemberTermId: stay.id,
      termId: stay.termId,
      roomId: stay.roomAssignment?.room.id ?? null,
      roomName: stay.roomAssignment?.room.name ?? null,
    })),
  }
}

/** What a bed decision needs from a term: its rooms and how many people sleep or are confirmed. */
export type TermBedState = {
  rooms: RoomCapacity[]
  confirmedGenders: Gender[]
}

@Injectable()
export class TeamRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(eventId: string, organizationId: string): Promise<Team> {
    const [terms, mealOptions, members] = await Promise.all([
      this.prisma.term.findMany({
        where: { eventId, organizationId, cancelledAt: null },
        orderBy: [{ startsOn: "asc" }, { id: "asc" }],
        select: { id: true, name: true, startsOn: true, endsOn: true },
      }),
      this.prisma.mealOption.findMany({
        where: { eventId, organizationId },
        orderBy: { position: "asc" },
        select: { id: true, name: true },
      }),
      this.prisma.teamMember.findMany({
        where: { eventId, organizationId },
        include: memberInclude,
        orderBy: [{ name: "asc" }, { id: "asc" }],
      }),
    ])
    return {
      terms: terms.map((term) => ({
        id: term.id,
        name: term.name,
        startsOn: isoDate(term.startsOn),
        endsOn: isoDate(term.endsOn),
      })),
      mealOptions,
      members: members.map(toMember),
    }
  }

  async findEvent(tx: Transaction, eventId: string): Promise<TeamMemberEvent> {
    const db = prismaTransaction(tx)
    const [terms, mealOptions] = await Promise.all([
      db.term.findMany({ where: { eventId, cancelledAt: null }, select: { id: true } }),
      db.mealOption.findMany({ where: { eventId }, select: { id: true } }),
    ])
    return {
      activeTermIds: new Set(terms.map(({ id }) => id)),
      mealOptionIds: new Set(mealOptions.map(({ id }) => id)),
    }
  }

  async findOne(tx: Transaction, eventId: string, memberId: string): Promise<TeamMember | null> {
    const row = await prismaTransaction(tx).teamMember.findFirst({
      where: { id: memberId, eventId },
      include: memberInclude,
    })
    return row && toMember(row)
  }

  async create(
    tx: Transaction,
    scope: { eventId: string; organizationId: string },
    data: TeamMemberData,
  ): Promise<string> {
    const { termIds, mealOptionIds, ...fields } = data
    const row = await prismaTransaction(tx).teamMember.create({
      data: {
        ...fields,
        eventId: scope.eventId,
        organizationId: scope.organizationId,
        mealOptions: { connect: mealOptionIds.map((id) => ({ id })) },
        terms: {
          create: termIds.map((termId) => ({ termId, organizationId: scope.organizationId })),
        },
      },
      select: { id: true },
    })
    return row.id
  }

  /** Replaces the fields and the stays: a term left keeps nothing, so its bed is freed with it. */
  async update(
    tx: Transaction,
    scope: { organizationId: string },
    memberId: string,
    data: TeamMemberData,
  ): Promise<void> {
    const db = prismaTransaction(tx)
    const { termIds, mealOptionIds, ...fields } = data
    await db.teamMemberTerm.deleteMany({
      where: { teamMemberId: memberId, termId: { notIn: termIds } },
    })
    const kept = await db.teamMemberTerm.findMany({
      where: { teamMemberId: memberId },
      select: { termId: true },
    })
    const keptIds = new Set(kept.map(({ termId }) => termId))
    await db.teamMember.update({
      where: { id: memberId },
      data: {
        ...fields,
        mealOptions: { set: mealOptionIds.map((id) => ({ id })) },
        terms: {
          create: termIds
            .filter((termId) => !keptIds.has(termId))
            .map((termId) => ({ termId, organizationId: scope.organizationId })),
        },
      },
    })
  }

  async remove(tx: Transaction, memberId: string): Promise<void> {
    await prismaTransaction(tx).teamMember.delete({ where: { id: memberId } })
  }

  /** The stay of a member in a term, with its room, or `null` when it is not of this event. */
  async findStay(tx: Transaction, eventId: string, termId: string, teamMemberTermId: string) {
    return prismaTransaction(tx).teamMemberTerm.findFirst({
      where: { id: teamMemberTermId, termId, teamMember: { eventId }, term: { eventId } },
      select: {
        id: true,
        term: { select: { cancelledAt: true } },
        roomAssignment: {
          select: { id: true, room: { select: { id: true, isLocked: true } } },
        },
      },
    })
  }

  /** Any room by id, so the caller can tell a foreign one (403) from one of another term (409). */
  async findRoom(tx: Transaction, roomId: string) {
    return prismaTransaction(tx).room.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        organizationId: true,
        termId: true,
        gender: true,
        individual: true,
        isLocked: true,
        capacity: true,
        extraBeds: true,
        _count: { select: { assignments: true } },
      },
    })
  }

  /** A bed change can end or bring back a warning; stale confirmations must go with it. */
  async pruneWarnings(tx: Transaction, organizationId: string, termIds: string[]): Promise<void> {
    for (const termId of new Set(termIds)) {
      await pruneAcknowledgements(prismaTransaction(tx), { termId, organizationId })
    }
  }

  /** Rooms of the term and who is confirmed, without the member's own bed, so a move is no new bed. */
  async findTermBedState(
    tx: Transaction,
    termId: string,
    excludedStayId: string,
  ): Promise<TermBedState> {
    const db = prismaTransaction(tx)
    const [rooms, confirmed] = await Promise.all([
      db.room.findMany({
        where: { termId },
        select: {
          ...ROOM_CAPACITY_SELECT,
          assignments: {
            ...ROOM_CAPACITY_SELECT.assignments,
            where: {
              AND: [
                ROOM_CAPACITY_SELECT.assignments.where,
                { NOT: { teamMemberTermId: excludedStayId } },
              ],
            },
          },
        },
      }),
      db.applicationTerm.findMany({
        where: { termId, status: "CONFIRMED" },
        select: { application: { select: { gender: true } } },
      }),
    ])
    return { rooms, confirmedGenders: confirmed.map(({ application }) => application.gender) }
  }

  async setBed(
    tx: Transaction,
    scope: { organizationId: string },
    teamMemberTermId: string,
    roomId: string,
  ): Promise<void> {
    await prismaTransaction(tx).roomAssignment.upsert({
      where: { teamMemberTermId },
      create: { organizationId: scope.organizationId, teamMemberTermId, roomId },
      update: { roomId },
    })
  }

  async clearBed(tx: Transaction, teamMemberTermId: string): Promise<void> {
    await prismaTransaction(tx).roomAssignment.deleteMany({ where: { teamMemberTermId } })
  }
}
