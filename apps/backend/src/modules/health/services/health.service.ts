import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { editorOf } from "@/modules/applications/domain/application-scope"
import { HealthAccessService } from "@/modules/health-access/services/health-access.service"
import {
  decideHealth,
  HealthInput,
  HealthRecord,
  healthWriteRoute,
} from "@/modules/health/domain/health"
import { HealthRepository } from "@/modules/health/repositories/health.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

/**
 * US-68: the health restriction of a participant. The account that submitted the application
 * writes it (with the explicit consent); only an organizer of the application's organization
 * reads it. Nothing else returns it.
 */
@Injectable()
export class HealthService {
  constructor(
    private readonly health: HealthRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly access: HealthAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** Someone else's application and a missing one look the same: 403 with no content. */
  async getOwn(user: Identity, applicationId: string): Promise<HealthRecord> {
    const record = await this.health.findOfUser(user.id, applicationId)
    if (!record) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not your application")
    return record
  }

  async saveOwn(user: Identity, applicationId: string, input: HealthInput): Promise<HealthRecord> {
    const organizationId = await this.health.findOrganizationId(user.id, applicationId)
    if (!organizationId) {
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not your application")
    }
    const stored = await this.health.findOfUser(user.id, applicationId)
    if (healthWriteRoute(stored?.note != null) === "request") {
      throw new AppException(
        HttpStatus.CONFLICT,
        "HEALTH_CHANGE_REQUEST_REQUIRED",
        "Filled-in health data changes only through a request to the organizer",
      )
    }
    if (!stored?.editable) throw this.closed()
    const decision = decideHealth(input)
    if (decision.kind === "invalid") {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Invalid health input")
    }
    if (decision.kind === "consent-required") {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        "HEALTH_CONSENT_REQUIRED",
        "The health restriction needs the explicit consent with its processing",
      )
    }
    // The access log records the applicant's writes too: who entered or changed the data (D-326).
    if (decision.kind === "clear") {
      await this.changeConfirmation(user, organizationId, applicationId, false)
    } else if (decision.kind === "none") {
      await this.changeConfirmation(user, organizationId, applicationId, true)
    } else {
      await this.health.save(
        organizationId,
        applicationId,
        decision.note,
        new Date(),
        editorOf(user),
        false,
      )
    }
    return this.getOwn(user, applicationId)
  }

  /**
   * An organizer writes the restriction for a participant who does not use the application
   * (D-191, #789): only the first time, and only after confirming that the applicant gave the
   * explicit consent. Changing or deleting a stored note stays with the change request (D-122).
   */
  async saveByOrganizer(
    user: Identity,
    applicationId: string,
    input: { note: string; noRestriction?: boolean; consentConfirmed: boolean },
  ): Promise<HealthRecord> {
    const { organizationId } = await this.organizationAccess.assertCanAccessApplication(
      user,
      applicationId,
    )
    const decision = decideHealth({ ...input, consent: true })
    if (decision.kind === "clear" && input.noRestriction === false) {
      const editor = editorOf(user)
      await this.health.clearOrganizerConfirmation(organizationId, applicationId, editor)
      return this.readForOrganizer(organizationId, applicationId)
    }
    if (!input.consentConfirmed) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        "HEALTH_ORGANIZER_CONSENT_REQUIRED",
        "The organizer has to confirm the applicant's explicit consent",
      )
    }
    const stored = await this.health.findOfOrganization(organizationId, applicationId)
    if (!stored) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    if (healthWriteRoute(stored.note != null) === "request") {
      throw new AppException(HttpStatus.CONFLICT, "HEALTH_CHANGE_REQUEST_REQUIRED")
    }
    if (!stored.editable) throw this.closed()
    if (decision.kind === "invalid" || decision.kind === "clear") {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Invalid health input")
    }
    const editor = editorOf(user)
    if (decision.kind === "none") {
      await this.changeConfirmation(user, organizationId, applicationId, true, true)
    } else if (decision.kind === "save") {
      await this.health.save(organizationId, applicationId, decision.note, new Date(), editor, true)
    }
    return this.readForOrganizer(organizationId, applicationId)
  }

  private async changeConfirmation(
    user: Identity,
    organizationId: string,
    applicationId: string,
    isConfirmed: boolean,
    isOrganizer = false,
  ): Promise<void> {
    await this.unitOfWork.run(async (tx) => {
      const changed = await this.health.setConfirmation(
        tx,
        organizationId,
        applicationId,
        isConfirmed,
      )
      if (!changed) return
      if (isOrganizer) {
        await this.health.recordOrganizerConfirmation(
          tx,
          organizationId,
          applicationId,
          editorOf(user),
        )
      }
      await this.access.record(
        user,
        isConfirmed ? "ENTERED" : "CHANGED",
        "HEALTH",
        [{ organizationId, applicationId }],
        tx,
      )
    })
  }

  /** No first entry once every term is over or cancelled; the change request stays open. */
  private closed(): AppException {
    return new AppException(HttpStatus.CONFLICT, "HEALTH_EDIT_CLOSED")
  }

  /** Opening the restriction is recorded (D-326) when there is a note or a request to read, before it is returned. */
  async getForOrganizer(user: Identity, applicationId: string): Promise<HealthRecord> {
    const { organizationId } = await this.organizationAccess.assertCanAccessApplication(
      user,
      applicationId,
    )
    const record = await this.readForOrganizer(organizationId, applicationId)
    if (record.note !== null || record.pendingRequest !== null) {
      await this.access.record(user, "VIEWED", "HEALTH", [{ organizationId, applicationId }])
    }
    return record
  }

  /** Returns what a write has just stored: the organizer wrote it, so it is not a view. */
  private async readForOrganizer(
    organizationId: string,
    applicationId: string,
  ): Promise<HealthRecord> {
    const record = await this.health.findOfOrganization(organizationId, applicationId)
    if (!record) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return record
  }
}
