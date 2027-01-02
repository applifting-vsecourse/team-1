import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { editorOf } from "@/modules/applications/domain/application-scope"
import {
  approvedTermChangeEmail,
  ChangeRequest,
} from "@/modules/applications/domain/change-request"
import {
  participantChangeAllowed,
  rejectTermRequest,
} from "@/modules/applications/domain/participant-term-change"
import { ChangeRequestRepository } from "@/modules/applications/repositories/change-request.repository"
import { TermStatusRepository } from "@/modules/applications/repositories/term-status.repository"
import { TermStatusService } from "@/modules/applications/services/term-status.service"
import { HealthAccessService } from "@/modules/health-access/services/health-access.service"
import { decideHealth, HealthInput } from "@/modules/health/domain/health"
import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class ChangeRequestService {
  constructor(
    private readonly requests: ChangeRequestRepository,
    private readonly terms: TermStatusRepository,
    private readonly access: OrganizationAccessService,
    private readonly emailQueue: QueuedEmailDispatcher,
    private readonly statuses: TermStatusService,
    private readonly unitOfWork: UnitOfWork,
    private readonly healthAccess: HealthAccessService,
  ) {}

  async submit(
    user: Identity,
    applicationId: string,
    termIds: string[],
    expectedCurrentTermIds?: string[],
  ): Promise<ChangeRequest> {
    const request = await this.statuses.withParticipantSelection(
      user,
      applicationId,
      expectedCurrentTermIds,
      async (tx, application, currentIds) => {
        const { eventId, organizationId } = application
        const now = new Date()
        if (participantChangeAllowed(application.event.cancellationStartsOn, now)) {
          throw new AppException(HttpStatus.CONFLICT, "CHANGE_REQUEST_NOT_REQUIRED")
        }
        const addedIds = termIds.filter((id) => !currentIds.includes(id))
        const options = await this.requests.findTermRequestOptions(
          tx,
          organizationId,
          eventId,
          applicationId,
          addedIds,
        )
        const rejection = rejectTermRequest(application.terms, currentIds, termIds, options, now)
        if (rejection) {
          throw new AppException(
            rejection === "VALIDATION_FAILED" ? HttpStatus.BAD_REQUEST : HttpStatus.CONFLICT,
            rejection,
          )
        }
        return this.requests.create(tx, {
          organizationId,
          eventId,
          applicationId,
          applicantId: user.id,
          currentTermIds: currentIds,
          requestedTermIds: termIds,
        })
      },
    )
    this.emailQueue.kick()
    return request
  }

  forParticipant(user: Identity, applicationId: string): Promise<ChangeRequest[]> {
    return this.requests.forParticipant(user.id, applicationId)
  }

  notificationsForParticipant(
    user: Identity,
  ): ReturnType<ChangeRequestRepository["notificationsForParticipant"]> {
    return this.requests.notificationsForParticipant(user.id)
  }

  markNotificationRead(user: Identity, requestId: string): Promise<void> {
    return this.requests.markNotificationRead(user.id, requestId)
  }

  async pendingForEvent(user: Identity, eventId: string): Promise<ChangeRequest[]> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.requests.pendingForEvent(organizationId, eventId)
  }

  async forOrganizer(user: Identity, eventId: string, requestId: string): Promise<ChangeRequest> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const request = await this.requireOrganizerRequest(organizationId, eventId, requestId)
    // Only the detail carries the health notes; opening it is the viewing (D-326), recorded before it is returned.
    if (request.kind === "HEALTH") {
      await this.healthAccess.record(user, "VIEWED", "HEALTH", [
        { organizationId, applicationId: request.applicationId },
      ])
    }
    return request
  }

  private async requireOrganizerRequest(
    organizationId: string,
    eventId: string,
    requestId: string,
  ): Promise<ChangeRequest> {
    const request = await this.requests.findForOrganizer(organizationId, eventId, requestId)
    if (!request) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return request
  }

  /** US-68: a request to change health data that is already filled in. */
  async submitHealth(
    user: Identity,
    applicationId: string,
    input: HealthInput,
  ): Promise<ChangeRequest> {
    return this.requests.createHealth(user.id, applicationId, decideHealth(input), editorOf(user))
  }

  async approve(user: Identity, eventId: string, requestId: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const request = await this.requireOrganizerRequest(organizationId, eventId, requestId)
    if (request.kind === "HEALTH") {
      return this.requests.approveHealth(organizationId, eventId, requestId, editorOf(user))
    }
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const change = await this.terms.applyApprovedTermChange(
        tx,
        organizationId,
        request,
        user.id,
        // The approved change may give up a confirmed bed, filled in this transaction.
        (beds, within) => this.statuses.fillFreedBeds(beds, within),
      )
      if (!change) throw new AppException(HttpStatus.CONFLICT, "CHANGE_REQUEST_STALE")
      await this.requests.saveEmailJob(tx, approvedTermChangeEmail(organizationId, request, change))
    })
    this.emailQueue.kick()
  }

  async reject(user: Identity, eventId: string, requestId: string, reason: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.requests.reject(organizationId, eventId, requestId, user.id, reason.trim())
    this.emailQueue.kick()
  }
}
