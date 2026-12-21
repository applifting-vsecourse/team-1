import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { ApplicationScope, editorOf } from "@/modules/applications/domain/application-scope"
import { isEditWindowOpen } from "@/modules/applications/domain/edit-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { roomWishesChanged } from "@/modules/notifications/domain/locked-requirements-warning"
import { LockedRequirementsNotificationsService } from "@/modules/notifications/services/locked-requirements-notifications.service"
import { RoomWishesRepository } from "@/modules/participants/repositories/room-wishes.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { cleanRoomWishes } from "@/shared/domain/room-wishes"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

/**
 * US-146: a participant with a confirmed term writes who they want to room with. The organizer
 * writes the same for the participant (D-191, #787), with the same conditions.
 */
@Injectable()
export class RoomWishesService {
  constructor(
    private readonly wishes: RoomWishesRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly requirementsNotifications: LockedRequirementsNotificationsService,
  ) {}

  /** An empty list deletes the wishes. Never touches the status, capacity or evaluation. */
  async save(
    user: Identity,
    applicationId: string,
    termId: string,
    names: string[],
    noRoomWishes = false,
  ): Promise<void> {
    await this.write({ userId: user.id }, applicationId, termId, names, noRoomWishes)
  }

  /** An organizer of the application's organization writes it; the history records who. */
  async saveByOrganizer(
    user: Identity,
    applicationId: string,
    termId: string,
    names: string[],
    noRoomWishes = false,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    await this.write({ organizationId }, applicationId, termId, names, noRoomWishes, editorOf(user))
  }

  private async write(
    scope: ApplicationScope,
    applicationId: string,
    termId: string,
    names: string[],
    noRoomWishes: boolean,
    editor?: ReturnType<typeof editorOf>,
  ): Promise<void> {
    const eventId = await this.wishes.findEvent(scope, applicationId)
    if (!eventId) {
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not your application")
    }
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const target = await this.wishes.findTarget(scope, applicationId, termId, tx)
      if (target.kind === "NOT_FOUND") {
        throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not your application")
      }
      if (target.kind === "TERM_CANCELLED") {
        throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")
      }
      if (target.kind === "NOT_AVAILABLE") {
        throw new AppException(HttpStatus.CONFLICT, "ROOM_WISHES_NOT_AVAILABLE")
      }
      if (!isEditWindowOpen(target.endsOn, todayInPrague(new Date()))) {
        throw new AppException(HttpStatus.CONFLICT, "TERM_EDIT_CLOSED")
      }
      const cleanedNames = cleanRoomWishes(names)
      if (noRoomWishes) {
        if (cleanedNames.length > 0) {
          throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
        }
        if (!(await this.wishes.decline(tx, target, scope, editor))) {
          throw new AppException(HttpStatus.CONFLICT, "ROOM_WISHES_NOT_AVAILABLE")
        }
      } else {
        await this.wishes.save(tx, target, cleanedNames, editor)
      }
      if (!editor && roomWishesChanged(target, { names: cleanedNames, noRoomWishes })) {
        await this.requirementsNotifications.recordChange(tx, target, {
          roommateWishesChanged: true,
          individualAccommodationChanged: false,
        })
      }
    })
  }
}
