import { UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  computeAvailablePlaces,
  computeFreeRoomBeds,
  type RoomCapacity,
} from "@/modules/applications/domain/capacity"
import type { Team, TeamMember } from "@/modules/team/domain/team"
import { decideTeamBed } from "@/modules/team/domain/team-bed"
import { decideTeamMember, type TeamMemberInput } from "@/modules/team/domain/team-member"
import { TeamRepository } from "@/modules/team/repositories/team.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import type { ErrorCode } from "@/shared/errors/error-code"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class TeamService {
  constructor(
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly team: TeamRepository,
  ) {}

  async list(user: Identity, eventId: string): Promise<Team> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.team.find(eventId, organizationId)
  }

  /** Writes run under the event lock, like the evaluation, so a member never races a confirmation. */
  async create(user: Identity, eventId: string, input: TeamMemberInput): Promise<TeamMember> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const decision = decideTeamMember(input, await this.team.findEvent(tx, eventId))
      if ("error" in decision) throw this.invalid(decision.error)
      const id = await this.team.create(tx, { eventId, organizationId }, decision.data)
      return (await this.team.findOne(tx, eventId, id))!
    })
  }

  async update(
    user: Identity,
    eventId: string,
    memberId: string,
    input: TeamMemberInput,
  ): Promise<TeamMember> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const before = await this.team.findOne(tx, eventId, memberId)
      if (!before) throw this.forbidden()
      const decision = decideTeamMember(input, await this.team.findEvent(tx, eventId))
      if ("error" in decision) throw this.invalid(decision.error)
      await this.team.update(tx, { organizationId }, memberId, decision.data)
      const after = (await this.team.findOne(tx, eventId, memberId))!
      await this.team.pruneWarnings(tx, organizationId, [
        ...before.terms.map(({ termId }) => termId),
        ...after.terms.map(({ termId }) => termId),
      ])
      return after
    })
  }

  async remove(user: Identity, eventId: string, memberId: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const member = await this.team.findOne(tx, eventId, memberId)
      if (!member) throw this.forbidden()
      await this.team.remove(tx, memberId)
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
    input: { roomId: string | null; confirmOverCapacity?: boolean },
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const stay = await this.team.findStay(tx, eventId, termId, teamMemberTermId)
      if (!stay) throw this.forbidden()
      if (stay.term.cancelledAt) throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")
      if (stay.roomAssignment?.room.isLocked)
        throw new AppException(HttpStatus.CONFLICT, "ROOM_LOCKED")
      if (input.roomId === null) {
        await this.team.clearBed(tx, teamMemberTermId)
        await this.team.pruneWarnings(tx, organizationId, [termId])
        return
      }
      const room = await this.team.findRoom(tx, input.roomId)
      if (!room || room.organizationId !== organizationId) throw this.forbidden()
      if (room.termId !== termId) throw new AppException(HttpStatus.CONFLICT, "ROOM_NOT_IN_TERM")
      // Putting them where they already are changes nothing.
      if (stay.roomAssignment?.room.id === room.id) return
      const state = await this.team.findTermBedState(tx, termId, teamMemberTermId)
      const decision = decideTeamBed({
        room: { ...room, freeBeds: computeFreeRoomBeds(room, room._count.assignments) },
        freeWithoutMember: computeAvailablePlaces(
          state.rooms satisfies RoomCapacity[],
          state.confirmedGenders,
        ),
        isOverCapacityConfirmed: input.confirmOverCapacity === true,
      })
      if ("error" in decision) throw new AppException(HttpStatus.CONFLICT, decision.error)
      await this.team.setBed(tx, { organizationId }, teamMemberTermId, room.id)
      await this.team.pruneWarnings(tx, organizationId, [termId])
    })
  }

  private invalid(code: ErrorCode) {
    return new AppException(HttpStatus.BAD_REQUEST, code)
  }

  /** An id of another event is as foreign as another organization's event, so both answer 403. */
  private forbidden() {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
  }
}
