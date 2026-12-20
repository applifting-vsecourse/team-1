import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { computeIndividualBeds, computeRoomCapacity } from "@/modules/applications/domain/capacity"
import { EventSetupService } from "@/modules/applications/services/event-setup.service"
import { BulkRoomsPlan, BulkRoomsResult } from "@/modules/events/domain/bulk-rooms"
import {
  isNightlyOccupancyAvailable,
  nightlyOccupancy,
  NightlyOccupancy,
} from "@/modules/events/domain/nightly-occupancy"
import { planRoomCopy } from "@/modules/events/domain/room-copy"
import { planRoomRemoval, RoomRemovalResult } from "@/modules/events/domain/room-removal"
import {
  RoomCopyStrategy,
  RoomGenderAssignment,
  RoomInput,
  RoomMode,
  TermRooms,
} from "@/modules/events/domain/rooms"
import { RoomsRepository } from "@/modules/events/repositories/rooms.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class RoomsService {
  constructor(
    private readonly repository: RoomsRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly eventSetup: EventSetupService,
  ) {}

  private async scope(user: Identity, eventId: string, termId: string) {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return { eventId, termId, organizationId }
  }

  async list(user: Identity, eventId: string, termId: string): Promise<TermRooms> {
    const term = await this.repository.find(await this.scope(user, eventId, termId))
    return {
      ...term,
      capacity: {
        ...computeRoomCapacity(term.rooms),
        individualBeds: computeIndividualBeds(term.rooms),
      },
    }
  }

  async nightlyOccupancy(
    user: Identity,
    eventId: string,
    termId: string,
  ): Promise<NightlyOccupancy> {
    const scope = await this.scope(user, eventId, termId)
    const term = await this.repository.findNightlyOccupancyInputs(scope)
    if (!isNightlyOccupancyAvailable(term.endsOn, new Date())) {
      throw new AppException(HttpStatus.CONFLICT, "NIGHTLY_OCCUPANCY_TERM_ENDED")
    }
    return nightlyOccupancy(term)
  }

  async setMode(
    user: Identity,
    eventId: string,
    termId: string,
    mode: RoomMode,
    assignments: RoomGenderAssignment[],
  ): Promise<void> {
    await this.repository.setMode(await this.scope(user, eventId, termId), mode, assignments)
  }

  async setPublished(
    user: Identity,
    eventId: string,
    termId: string,
    published: boolean,
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const term = await this.repository.findPublication(tx, scope)
      if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if ((term.roomsPublishedAt !== null) === published) return
      await this.repository.setPublished(tx, scope, published ? new Date() : null)
    })
  }

  async save(
    user: Identity,
    eventId: string,
    termId: string,
    input: RoomInput,
    id?: string,
  ): Promise<void> {
    await this.repository.save(await this.scope(user, eventId, termId), input, id)
  }

  async createBulk(
    user: Identity,
    eventId: string,
    termId: string,
    plan: BulkRoomsPlan,
  ): Promise<BulkRoomsResult> {
    return this.repository.createMany(await this.scope(user, eventId, termId), plan)
  }

  async setExtraBeds(
    user: Identity,
    eventId: string,
    termId: string,
    id: string,
    extraBeds: number,
  ): Promise<void> {
    await this.repository.setExtraBeds(await this.scope(user, eventId, termId), id, extraBeds)
  }

  async setLocked(
    user: Identity,
    eventId: string,
    termId: string,
    id: string,
    isLocked: boolean,
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      if (!(await this.repository.updateLock(tx, scope, id, isLocked))) {
        throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      }
    })
  }

  async remove(
    user: Identity,
    eventId: string,
    termId: string,
    id: string,
    confirmLocked = false,
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const room = await this.repository.findRoomForRemoval(tx, scope, id)
      if (!room) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (room.assignmentCount > 0) {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_HAS_ASSIGNMENTS")
      }
      if (room.isLocked && !confirmLocked) {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_LOCKED")
      }
      await this.eventSetup.preserveCompletedSetup(tx, eventId, scope.organizationId)
      await this.repository.remove(tx, scope, id)
    })
  }

  async removeBulk(
    user: Identity,
    eventId: string,
    termId: string,
    roomIds: string[],
    confirmedLockedRoomIds: string[],
  ): Promise<RoomRemovalResult> {
    const scope = await this.scope(user, eventId, termId)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const requestedIds = [...new Set(roomIds)]
      const rooms = await this.repository.findRoomsForRemoval(tx, scope, requestedIds)
      if (rooms?.length !== requestedIds.length) {
        throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      }
      const { deletable, deletedBeds, skipped } = planRoomRemoval(rooms, confirmedLockedRoomIds)
      if (deletable.length > 0) {
        await this.eventSetup.preserveCompletedSetup(tx, eventId, scope.organizationId)
        await this.repository.removeMany(tx, scope, deletable)
      }
      return { deletedCount: deletable.length, deletedBeds, skipped }
    })
  }

  async copy(
    user: Identity,
    eventId: string,
    termId: string,
    sourceTermId: string,
    strategy: RoomCopyStrategy,
    includeExtraBeds = false,
  ): Promise<void> {
    const scope = await this.scope(user, eventId, termId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const target = await this.repository.findCopyTerm(scope, tx)
      const source = await this.repository.findCopyTerm({ ...scope, termId: sourceTermId }, tx)
      if (!target || !source) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")

      const plan = planRoomCopy(target, source, strategy, includeExtraBeds)
      if (plan.kind === "INVALID_SOURCE") {
        throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
      }
      if (plan.kind === "NAME_COLLISION") {
        throw new AppException(
          HttpStatus.CONFLICT,
          "ROOM_COPY_NAMES_TAKEN",
          "Rooms with these names already exist in the term",
          { names: plan.names.join(", ") },
        )
      }
      await this.repository.saveCopy(scope, plan, tx)
      await this.eventSetup.launchDueRegistration(tx, eventId)
    })
  }
}
