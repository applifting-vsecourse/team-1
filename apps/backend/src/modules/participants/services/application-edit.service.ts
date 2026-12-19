import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { isValidBirthDate } from "@/modules/applications/domain/submission"
import { accommodationRequirementsChanged } from "@/modules/notifications/domain/locked-requirements-warning"
import { LockedRequirementsNotificationsService } from "@/modules/notifications/services/locked-requirements-notifications.service"
import {
  ApplicationEditRepository,
  EditableApplication,
  EditInput,
  EditScope,
} from "@/modules/participants/repositories/application-edit.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { normalizeAccommodation } from "@/shared/domain/accommodation"
import { isValidPhone, normalizePhone } from "@/shared/domain/phone"
import { normalizePronouns } from "@/shared/domain/pronouns"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

/** The phone is optional; an omitted pronouns field preserves the saved value. */
type EditRequest = Omit<EditInput, "phone" | "pronouns"> & {
  phone?: string | null
  pronouns?: string | null
}

@Injectable()
export class ApplicationEditService {
  constructor(
    private readonly edits: ApplicationEditRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly requirementsNotifications: LockedRequirementsNotificationsService,
  ) {}

  async get(user: Identity, applicationId: string): Promise<EditableApplication> {
    const application = await this.edits.findOneOfUser(user.id, applicationId)
    if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return application
  }

  async save(
    user: Identity,
    applicationId: string,
    input: EditRequest,
  ): Promise<EditableApplication> {
    return this.write({ userId: user.id }, user, applicationId, input)
  }

  /** An organizer of the application's organization edits it (D-141); the applicant is not e-mailed (D-104). */
  async saveByOrganizer(
    user: Identity,
    applicationId: string,
    input: EditRequest,
  ): Promise<EditableApplication> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    return this.write({ organizationId }, user, applicationId, input)
  }

  private async write(
    scope: EditScope,
    user: Identity,
    applicationId: string,
    input: EditRequest,
  ): Promise<EditableApplication> {
    const validated = this.validated(input)
    const eventId = await this.edits.findEvent(scope, applicationId)
    if (!eventId) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")

    // Submission and term changes use the event lock for the duplicate check too.
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const result = await this.edits.save(tx, scope, this.editor(user), applicationId, validated)
      if (!result) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if ("userId" in scope && accommodationRequirementsChanged(result.changedFields)) {
        await this.requirementsNotifications.recordChange(
          tx,
          { organizationId: result.organizationId, applicationId, eventId },
          { individualAccommodationChanged: true, roommateWishesChanged: false },
        )
      }
      return result.application
    })
  }

  private editor(user: Identity) {
    return { id: user.id, name: user.name?.trim() || user.email }
  }

  private validated(input: EditRequest) {
    const normalized = {
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      ...(input.pronouns === undefined ? {} : { pronouns: normalizePronouns(input.pronouns) }),
      birthDate: input.birthDate,
      phone: normalizePhone(input.phone),
      ...normalizeAccommodation(input.individualAccommodation, input.accommodationRequest),
    }
    if (!normalized.firstName || !normalized.lastName || !isValidBirthDate(normalized.birthDate)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    // The phone is optional; a filled-in one has to be a phone.
    if (!isValidPhone(normalized.phone)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_PHONE")
    }
    return normalized
  }
}
