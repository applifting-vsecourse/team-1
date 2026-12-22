import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { computeAvailablePlaces, type RoomCapacity } from "@/modules/applications/domain/capacity"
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
      if (!(await this.team.findOne(tx, eventId, memberId))) throw this.forbidden()
      const decision = decideTeamMember(input, await this.team.findEvent(tx, eventId))
      if ("error" in decision) throw this.invalid(decision.error)
      await this.team.update(tx, { organizationId }, memberId, decision.data)
      return (await this.team.findOne(tx, eventId, memberId))!
    })
  }

  async remove(user: Identity, eventId: string, memberId: string): Promise<void> {
    await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      if (!(await this.team.findOne(tx, eventId, memberId))) throw this.forbidden()
      await this.team.remove(tx, memberId)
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
        return
      }
      const room = await this.team.findRoom(tx, termId, input.roomId)
      if (!room) throw new AppException(HttpStatus.CONFLICT, "ROOM_NOT_IN_TERM")
      const state = await this.team.findTermBedState(tx, termId, teamMemberTermId)
      const decision = decideTeamBed({
        room,
        freeWithoutMember: computeAvailablePlaces(
          state.rooms satisfies RoomCapacity[],
          state.confirmedGenders,
        ),
        isOverCapacityConfirmed: input.confirmOverCapacity === true,
      })
      if ("error" in decision) throw new AppException(HttpStatus.CONFLICT, decision.error)
      await this.team.setBed(tx, { organizationId }, teamMemberTermId, room.id)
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
