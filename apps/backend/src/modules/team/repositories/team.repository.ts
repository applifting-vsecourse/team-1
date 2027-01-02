import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { pruneAcknowledgements } from "@/modules/events/repositories/room-warnings.queries"
import type {
  Team,
  TeamBedStay,
  TeamMember,
  TeamRoom,
  TermBedState,
} from "@/modules/team/domain/team"
import type { TeamMemberData, TeamMemberEvent } from "@/modules/team/domain/team-member"
import { Injectable } from "@nestjs/common"

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

const memberInclude = {
  mealOptions: { select: { id: true } },
  terms: {
    select: {
      id: true,
      termId: true,
      roomAssignment: { select: { room: { select: { id: true, name: true, isLocked: true } } } },
    },
  },
} satisfies Prisma.TeamMemberInclude

function toMember(row: Prisma.TeamMemberGetPayload<{ include: typeof memberInclude }>): TeamMember {
  return {
    id: row.id,
    updatedAt: row.updatedAt,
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
      roomIsLocked: stay.roomAssignment?.room.isLocked ?? false,
    })),
  }
}

type EventScope = { eventId: string; organizationId: string }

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

  async findEvent(
    tx: Transaction,
    scope: EventScope,
  ): Promise<TeamMemberEvent & { termIds: ReadonlySet<string> }> {
    const db = prismaTransaction(tx)
    const [terms, mealOptions] = await Promise.all([
      db.term.findMany({ where: scope, select: { id: true, cancelledAt: true } }),
      db.mealOption.findMany({ where: scope, select: { id: true } }),
    ])
    return {
      termIds: new Set(terms.map(({ id }) => id)),
      activeTermIds: new Set(terms.filter((term) => !term.cancelledAt).map(({ id }) => id)),
      mealOptionIds: new Set(mealOptions.map(({ id }) => id)),
    }
  }

  async findOne(tx: Transaction, scope: EventScope, memberId: string): Promise<TeamMember | null> {
    const row = await prismaTransaction(tx).teamMember.findUnique({
      where: { id: memberId, ...scope },
      include: memberInclude,
    })
    return row && toMember(row)
  }

  async create(tx: Transaction, scope: EventScope, data: TeamMemberData): Promise<string> {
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
    scope: EventScope,
    memberId: string,
    data: TeamMemberData,
  ): Promise<void> {
    const db = prismaTransaction(tx)
    const { termIds, mealOptionIds, ...fields } = data
    await db.teamMemberTerm.deleteMany({
      where: {
        teamMemberId: memberId,
        organizationId: scope.organizationId,
        termId: { notIn: termIds },
      },
    })
    const kept = await db.teamMemberTerm.findMany({
      where: { teamMemberId: memberId, organizationId: scope.organizationId },
      select: { termId: true },
    })
    const keptIds = new Set(kept.map(({ termId }) => termId))
    await db.teamMember.update({
      where: { id: memberId, ...scope },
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

  async remove(tx: Transaction, scope: EventScope, memberId: string): Promise<void> {
    await prismaTransaction(tx).teamMember.delete({ where: { id: memberId, ...scope } })
  }

  async findStay(
    tx: Transaction,
    scope: EventScope,
    termId: string,
    teamMemberTermId: string,
  ): Promise<TeamBedStay | null> {
    const stay = await prismaTransaction(tx).teamMemberTerm.findUnique({
      where: {
        id: teamMemberTermId,
        termId,
        organizationId: scope.organizationId,
        teamMember: scope,
        term: scope,
      },
      select: {
        term: { select: { cancelledAt: true } },
        roomAssignment: {
          select: {
            room: { select: { id: true, gender: true, individual: true, isLocked: true } },
          },
        },
      },
    })
    return (
      stay && {
        isCancelled: stay.term.cancelledAt !== null,
        room: stay.roomAssignment?.room ?? null,
      }
    )
  }

  async findRoom(
    tx: Transaction,
    organizationId: string,
    roomId: string,
  ): Promise<TeamRoom | null> {
    const row = await prismaTransaction(tx).room.findUnique({
      where: { id: roomId, organizationId },
      select: {
        id: true,
        termId: true,
        gender: true,
        individual: true,
        isLocked: true,
        capacity: true,
        extraBeds: true,
        _count: { select: { assignments: true } },
      },
    })
    if (!row) return null
    const { _count, ...room } = row
    return { ...room, assignedCount: _count.assignments }
  }

  /** A bed change can end or bring back a warning; stale confirmations must go with it. */
  async pruneWarnings(tx: Transaction, organizationId: string, termIds: string[]): Promise<void> {
    for (const termId of new Set(termIds)) {
      await pruneAcknowledgements(prismaTransaction(tx), { termId, organizationId })
    }
  }

  async findTermBedState(
    tx: Transaction,
    organizationId: string,
    termId: string,
  ): Promise<TermBedState> {
    const db = prismaTransaction(tx)
    const [rooms, confirmed] = await Promise.all([
      db.room.findMany({ where: { termId, organizationId }, select: ROOM_CAPACITY_SELECT }),
      db.applicationTerm.findMany({
        where: { termId, organizationId, status: "CONFIRMED" },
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
      where: { teamMemberTermId, organizationId: scope.organizationId },
      create: { organizationId: scope.organizationId, teamMemberTermId, roomId },
      update: { roomId },
    })
  }

  async clearBed(tx: Transaction, organizationId: string, teamMemberTermId: string): Promise<void> {
    await prismaTransaction(tx).roomAssignment.deleteMany({
      where: { teamMemberTermId, organizationId },
    })
  }
}
