import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import {
  findSameNamedRoom,
  hasUnconfirmedRoomLock,
  isAssignmentChangeBlocked,
  isRoomMoveOutdated,
  rejectAssignment,
  RoomAssignmentCommand,
  RoomMoveOption,
  TermAssignments,
} from "@/modules/events/domain/room-assignment"
import {
  GroupAssignmentCommand,
  groupAssignmentOptions,
  planGroupDestination,
} from "@/modules/events/domain/room-group-assignment"
import {
  ProposalPlacement,
  proposeRepeatRoomAssignments,
  rejectProposalChanges,
  RoomProposal,
} from "@/modules/events/domain/room-proposal"
import { RoomWarningKind } from "@/modules/events/domain/room-warnings"
import {
  RoomAssignmentsRepository,
  TermScope,
} from "@/modules/events/repositories/room-assignments.repository"
import { RequirementsWarningReference } from "@/modules/notifications/domain/locked-requirements-warning"
import { LockedRequirementsNotificationsRepository } from "@/modules/notifications/repositories/locked-requirements-notifications.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class RoomAssignmentsService {
  constructor(
    private readonly repository: RoomAssignmentsRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly requirementsNotifications: LockedRequirementsNotificationsRepository,
  ) {}

  private async scope(user: Identity, eventId: string, termId: string) {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return { eventId, termId, organizationId }
  }

  async list(user: Identity, eventId: string, termId: string): Promise<TermAssignments> {
    return this.repository.find(await this.scope(user, eventId, termId))
  }

  async moveOptions(
    user: Identity,
    eventId: string,
    termId: string,
    applicationTermId: string,
  ): Promise<RoomMoveOption[]> {
    const scope = await this.scope(user, eventId, termId)
    const options = await this.repository.findMoveOptions(scope, applicationTermId)
    if (!options) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return options
  }

  private async withinTerm<T>(
    scope: TermScope,
    work: (tx: Transaction, roomsPublished: boolean) => Promise<T>,
  ): Promise<T> {
    return this.unitOfWork.forEvent(scope.eventId, async (tx) => {
      const term = await this.repository.findTerm(scope, tx)
      if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (term.cancelledAt) throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")
      return work(tx, term.roomsPublishedAt !== null)
    })
  }

  private async place(
    scope: TermScope,
    applicant: {
      id: string
      status: ApplicationTermStatus
      roomAssignment: {
        roomId: string
        isLocked: boolean
        room: { id: string; isLocked: boolean }
      } | null
    },
    room: { id: string; capacity: number; extraBeds: number; isLocked: boolean },
    confirmation: { extraBed: boolean; assignmentLock: boolean; roomIds: readonly string[] },
    tx: Transaction,
  ): Promise<void> {
    if (isAssignmentChangeBlocked(applicant.roomAssignment, room.id, confirmation.assignmentLock)) {
      throw new AppException(HttpStatus.CONFLICT, "ROOM_ASSIGNMENT_LOCKED")
    }
    if (
      hasUnconfirmedRoomLock(applicant.roomAssignment?.room ?? null, room, confirmation.roomIds)
    ) {
      throw new AppException(HttpStatus.CONFLICT, "ROOM_LOCKED")
    }
    const rejection = rejectAssignment({
      status: applicant.status,
      room,
      assignedCount: await this.repository.countAssigned(scope, room.id, tx),
      alreadyInRoom: applicant.roomAssignment?.roomId === room.id,
    })
    const addExtraBed = rejection === "ROOM_FULL" && confirmation.extraBed
    if (rejection && !addExtraBed) throw new AppException(HttpStatus.CONFLICT, rejection)
    await this.repository.saveAssignment(scope, applicant.id, room.id, addExtraBed, tx)
    if (applicant.roomAssignment?.isLocked && applicant.roomAssignment.roomId !== room.id) {
      await this.requirementsNotifications.dismissForAssignment(tx, scope, applicant.id)
    }
  }

  async assign(
    user: Identity,
    eventId: string,
    termId: string,
    applicationTermId: string,
    {
      roomId,
      alsoTermIds = [],
      confirmExtraBed,
      confirmLocked,
      confirmedRoomIds,
      move,
    }: RoomAssignmentCommand,
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.withinTerm(scope, async (tx) => {
      const application = await this.repository.findApplication(scope, applicationTermId, tx)
      const room = await this.repository.findRoom(scope, roomId, tx)
      if (!application || !room) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (room.termId !== termId) throw new AppException(HttpStatus.CONFLICT, "ROOM_NOT_IN_TERM")
      if (
        move &&
        isRoomMoveOutdated(application.roomAssignment?.roomId ?? null, move.sourceRoomId, roomId)
      ) {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_MOVE_OUTDATED")
      }
      await this.place(
        scope,
        application,
        room,
        {
          extraBed: confirmExtraBed === true,
          assignmentLock: confirmLocked === true,
          roomIds: confirmedRoomIds ?? [],
        },
        tx,
      )

      const movesByTerm = new Map(move?.otherTerms.map((change) => [change.termId, change]))
      const termIds = move ? movesByTerm.keys() : new Set(alsoTermIds).keys()
      for (const otherTermId of termIds) {
        if (otherTermId === termId) continue
        const other = await this.repository.findOtherApplication(
          scope,
          application.applicationId,
          otherTermId,
          tx,
        )
        if (!other) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
        if (other.term.cancelledAt) throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")
        const match = findSameNamedRoom(other.term.rooms, room.name)
        if (!match) throw new AppException(HttpStatus.CONFLICT, "ROOM_ASSIGNMENT_NO_MATCHING_ROOM")
        const change = movesByTerm.get(otherTermId)
        if (
          (change && change.destinationRoomId !== match.id) ||
          isRoomMoveOutdated(
            other.roomAssignment?.roomId ?? null,
            change?.sourceRoomId ?? null,
            match.id,
          )
        ) {
          throw new AppException(HttpStatus.CONFLICT, "ROOM_MOVE_OUTDATED")
        }
        const otherScope = { ...scope, termId: otherTermId }
        await this.place(
          otherScope,
          other,
          match,
          {
            extraBed: (change ? change.confirmExtraBed : confirmExtraBed) === true,
            assignmentLock: change?.confirmLocked === true,
            roomIds: confirmedRoomIds ?? [],
          },
          tx,
        )
        await this.repository.finishAssignmentChange(otherScope, tx)
      }
      await this.repository.finishAssignmentChange(scope, tx)
    })
  }

  async groupOptions(user: Identity, eventId: string, termId: string, roomId: string) {
    const state = await this.repository.findGroupState(
      await this.scope(user, eventId, termId),
      roomId,
    )
    if (!state) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return groupAssignmentOptions(state)
  }

  async assignGroup(
    user: Identity,
    eventId: string,
    termId: string,
    roomId: string,
    command: GroupAssignmentCommand,
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.withinTerm(scope, async (tx) => {
      const state = await this.repository.findGroupState(scope, roomId, tx)
      if (!state) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      for (const destination of command.destinations) {
        const plan = planGroupDestination(state, destination, command.confirmedRoomIds)
        if (plan.error) {
          const status = plan.error === "FORBIDDEN" ? HttpStatus.FORBIDDEN : HttpStatus.CONFLICT
          throw new AppException(status, plan.error)
        }
        const target = { ...scope, termId: destination.termId }
        for (const { application, addExtraBed } of plan.changes) {
          await this.repository.saveAssignment(
            target,
            application.id,
            destination.roomId,
            addExtraBed,
            tx,
          )
          if (application.roomAssignment?.isLocked) {
            await this.requirementsNotifications.dismissForAssignment(tx, target, application.id)
          }
        }
        if (plan.changes.length) await this.repository.finishAssignmentChange(target, tx)
      }
    })
  }

  async propose(user: Identity, eventId: string, termId: string): Promise<RoomProposal> {
    const scope = await this.scope(user, eventId, termId)
    const { rooms, participants } = await this.withinTerm(scope, (tx) =>
      this.repository.findProposalInput(scope, tx),
    )
    return proposeRepeatRoomAssignments(rooms, participants)
  }

  async assignMany(
    user: Identity,
    eventId: string,
    termId: string,
    items: ProposalPlacement[],
    confirmPublished: boolean,
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.withinTerm(scope, async (tx, roomsPublished) => {
      const state = await this.repository.findProposalSaveState(scope, items, tx)
      const rejection = rejectProposalChanges(termId, items, state, {
        published: roomsPublished,
        confirmed: confirmPublished,
      })
      if (rejection) {
        throw new AppException(
          rejection === "FORBIDDEN" ? HttpStatus.FORBIDDEN : HttpStatus.CONFLICT,
          rejection,
        )
      }
      await this.repository.saveProposal(scope, items, tx)
      await this.repository.finishAssignmentChange(scope, tx)
    })
  }

  async setLocked(
    user: Identity,
    eventId: string,
    termId: string,
    applicationTermId: string,
    roomId: string,
    isLocked: boolean,
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.withinTerm(scope, async (tx) => {
      const application = await this.repository.findApplication(scope, applicationTermId, tx)
      const room = await this.repository.findRoom(scope, roomId, tx)
      if (!application || !room) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (application.roomAssignment?.roomId !== roomId) {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_PROPOSAL_OUTDATED")
      }
      await this.repository.setLocked(scope, applicationTermId, roomId, isLocked, tx)
      if (!isLocked) {
        await this.requirementsNotifications.dismissForAssignment(tx, scope, applicationTermId)
      }
    })
  }

  async unassign(
    user: Identity,
    eventId: string,
    termId: string,
    applicationTermId: string,
    confirmLocked = false,
    confirmedRoomIds: readonly string[] = [],
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.withinTerm(scope, async (tx) => {
      const application = await this.repository.findApplication(scope, applicationTermId, tx)
      if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (isAssignmentChangeBlocked(application.roomAssignment, null, confirmLocked)) {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_ASSIGNMENT_LOCKED")
      }
      if (
        hasUnconfirmedRoomLock(application.roomAssignment?.room ?? null, null, confirmedRoomIds)
      ) {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_LOCKED")
      }
      await this.repository.removeAssignment(applicationTermId, tx)
      if (application.roomAssignment?.isLocked) {
        await this.requirementsNotifications.dismissForAssignment(tx, scope, applicationTermId)
      }
      await this.repository.finishAssignmentChange(scope, tx)
    })
  }

  async acknowledgeRequirementsWarnings(
    user: Identity,
    eventId: string,
    termId: string,
    warnings: RequirementsWarningReference[],
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.withinTerm(scope, async (tx) => {
      const ids = [...new Set(warnings.map(({ applicationTermId }) => applicationTermId))]
      if (!(await this.repository.containsApplications(scope, ids, tx))) {
        throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      }
      await this.requirementsNotifications.acknowledge(tx, scope, warnings)
    })
  }

  async acknowledgeWarning(
    user: Identity,
    eventId: string,
    termId: string,
    input: {
      kind: RoomWarningKind
      roomId: string | null
      applicationTermId: string | null
      note: string
    },
  ): Promise<void> {
    await this.repository.acknowledge(
      await this.scope(user, eventId, termId),
      input,
      user.name ?? user.email,
    )
  }
}
