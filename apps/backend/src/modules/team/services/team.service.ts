import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  computeFreeRoomBeds,
  exceedsTermCapacityForTeamBed,
} from "@/modules/applications/domain/capacity"
import { hasUnconfirmedRoomLock } from "@/modules/events/domain/room-assignment"
import {
  hasMealRestriction,
  mealsWrite,
  type HealthAccessKind,
} from "@/modules/health-access/domain/health-access"
import { HealthAccessService } from "@/modules/health-access/services/health-access.service"
import type { Team, TeamMember } from "@/modules/team/domain/team"
import { decideTeamBed } from "@/modules/team/domain/team-bed"
import {
  decideTeamMember,
  type TeamMemberData,
  type TeamMemberInput,
} from "@/modules/team/domain/team-member"
import { TeamRepository } from "@/modules/team/repositories/team.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class TeamService {
  constructor(
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly team: TeamRepository,
    private readonly healthAccess: HealthAccessService,
  ) {}

  async list(user: Identity, eventId: string): Promise<Team> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.team.find(eventId, organizationId)
  }

  /** Writes run under the event lock, like the evaluation, so a member never races a confirmation. */
  async create(user: Identity, eventId: string, input: TeamMemberInput): Promise<TeamMember> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const scope = { eventId, organizationId }
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const data = await this.validateMember(tx, scope, input)
      const id = await this.team.create(tx, scope, data)
      const created = (await this.team.findOne(tx, scope, id))!
      await this.recordMealsWrite(user, organizationId, created, null, tx)
      return created
    })
  }

  async update(
    user: Identity,
    eventId: string,
    memberId: string,
    input: TeamMemberInput,
    confirmedRoomIds: string[] = [],
  ): Promise<TeamMember> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const scope = { eventId, organizationId }
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const before = await this.team.findOne(tx, scope, memberId)
      if (!before) throw this.forbidden()
      const validated = await this.validateMember(tx, scope, input)
      // A form that never saw the stored restrictions (an older client, a list without them) must not clear them.
      const data = input.mealsKnown
        ? validated
        : { ...validated, mealOptionIds: before.mealOptionIds, allergies: before.allergies }
      this.assertBedReleasesConfirmed(
        before.terms.filter(({ termId }) => !data.termIds.includes(termId)),
        confirmedRoomIds,
      )
      await this.team.update(tx, scope, memberId, data)
      const after = (await this.team.findOne(tx, scope, memberId))!
      await this.recordMealsWrite(user, organizationId, after, before, tx)
      await this.team.pruneWarnings(tx, organizationId, [
        ...before.terms.map(({ termId }) => termId),
        ...after.terms.map(({ termId }) => termId),
      ])
      return after
    })
  }

  /**
   * The meal restrictions of one member, for the edit dialog. Opening them is the actual viewing (D-381),
   * so it is recorded before they leave the server; a member without any shows nothing and records nothing.
   */
  async meals(
    user: Identity,
    eventId: string,
    memberId: string,
  ): Promise<Pick<TeamMember, "mealOptionIds" | "allergies">> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const member = await this.team.findOne(tx, { eventId, organizationId }, memberId)
      if (!member) throw this.forbidden()
      if (
        hasMealRestriction({
          optionIds: member.mealOptionIds,
          allergies: member.allergies,
          specialRequest: null,
        })
      ) {
        await this.healthAccess.record(
          user,
          "VIEWED",
          "MEALS",
          [{ organizationId, teamMemberId: memberId, teamMemberName: member.name }],
          tx,
        )
      }
      return { mealOptionIds: member.mealOptionIds, allergies: member.allergies }
    })
  }

  async remove(
    user: Identity,
    eventId: string,
    memberId: string,
    confirmedRoomIds: string[] = [],
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const scope = { eventId, organizationId }
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const member = await this.team.findOne(tx, scope, memberId)
      if (!member) throw this.forbidden()
      this.assertBedReleasesConfirmed(member.terms, confirmedRoomIds)
      await this.team.remove(tx, scope, memberId)
      await this.team.pruneWarnings(
        tx,
        organizationId,
        member.terms.map(({ termId }) => termId),
      )
    })
  }

  /**
   * Gives a member's stay in a term a bed, or takes it away with a null room (D-372). Nothing else
   * moves: a bed that exceeds the capacity needs the organizer's confirmation, and freeing one
   * does not confirm a waitlisted applicant, who is only offered it.
   */
  async setBed(
    user: Identity,
    eventId: string,
    termId: string,
    teamMemberTermId: string,
    input: { roomId: string | null; confirmOverCapacity?: boolean; confirmedRoomIds?: string[] },
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const stay = await this.team.findStay(
        tx,
        { eventId, organizationId },
        termId,
        teamMemberTermId,
      )
      if (!stay) throw this.forbidden()
      if (stay.isCancelled) throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")

      const room =
        input.roomId === null ? null : await this.team.findRoom(tx, organizationId, input.roomId)
      if (input.roomId !== null && !room) throw this.forbidden()
      if (room && room.termId !== termId) {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_NOT_IN_TERM")
      }
      if (stay.room?.id === room?.id) return
      if (hasUnconfirmedRoomLock(stay.room, room, input.confirmedRoomIds ?? [])) {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_LOCKED")
      }
      if (!room) {
        await this.team.clearBed(tx, organizationId, teamMemberTermId)
        await this.team.pruneWarnings(tx, organizationId, [termId])
        return
      }

      const state = await this.team.findTermBedState(tx, organizationId, termId)
      const decision = decideTeamBed({
        freeBeds: computeFreeRoomBeds(room, room.assignedCount),
        exceedsTermCapacity: exceedsTermCapacityForTeamBed(
          state.rooms,
          state.confirmedGenders,
          stay.room,
          room,
        ),
        isOverCapacityConfirmed: input.confirmOverCapacity === true,
      })
      if ("error" in decision) throw new AppException(HttpStatus.CONFLICT, decision.error)
      await this.team.setBed(tx, { organizationId }, teamMemberTermId, room.id)
      await this.team.pruneWarnings(tx, organizationId, [termId])
    })
  }

  /** Entering or changing the restrictions is recorded with the data, in the same transaction (D-326). */
  private async recordMealsWrite(
    user: Identity,
    organizationId: string,
    after: TeamMember,
    before: TeamMember | null,
    tx: Transaction,
  ): Promise<void> {
    const fields = (member: TeamMember) => ({
      optionIds: member.mealOptionIds,
      allergies: member.allergies,
      specialRequest: null,
      noRestrictions: false,
    })
    const kind: HealthAccessKind | null = mealsWrite(
      before ? fields(before) : { ...fields(after), optionIds: [], allergies: null },
      fields(after),
    )
    if (!kind) return
    await this.healthAccess.record(
      user,
      kind,
      "MEALS",
      [{ organizationId, teamMemberId: after.id, teamMemberName: after.name }],
      tx,
    )
  }

  private async validateMember(
    tx: Transaction,
    scope: { eventId: string; organizationId: string },
    input: TeamMemberInput,
  ): Promise<TeamMemberData> {
    const event = await this.team.findEvent(tx, scope)
    if (
      input.termIds.some((id) => !event.termIds.has(id)) ||
      input.mealOptionIds?.some((id) => !event.mealOptionIds.has(id))
    ) {
      throw this.forbidden()
    }
    const decision = decideTeamMember(input, event)
    if ("error" in decision) throw new AppException(HttpStatus.BAD_REQUEST, decision.error)
    return decision.data
  }

  private assertBedReleasesConfirmed(stays: TeamMember["terms"], confirmedRoomIds: string[]): void {
    const needsConfirmation = stays.some(
      ({ roomId, roomIsLocked }) =>
        roomId !== null &&
        hasUnconfirmedRoomLock({ id: roomId, isLocked: roomIsLocked }, null, confirmedRoomIds),
    )
    if (needsConfirmation) throw new AppException(HttpStatus.CONFLICT, "ROOM_LOCKED")
  }

  /** An id of another event is as foreign as another organization's event, so both answer 403. */
  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
  }
}
