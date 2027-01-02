import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { ApplicationScope, editorOf } from "@/modules/applications/domain/application-scope"
import { isEditWindowOpen } from "@/modules/applications/domain/edit-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  ApplicationTransport,
  EventTransport,
  isDepartureWithinTerm,
  isTransportAssignmentOpen,
  isValidCapacity,
  normalizeInput,
  previewTransportAssignment,
  TermTransportAssignmentPreview,
  TermTransportParticipants,
  TransportInput,
  TransportKind,
  TransportParticipants,
} from "@/modules/transport/domain/transport"
import { decideTransportRemoval } from "@/modules/transport/domain/transport-removal"
import { TransportRepository } from "@/modules/transport/repositories/transport.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class TransportService {
  constructor(
    private readonly repository: TransportRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  private async scope(user: Identity, eventId: string) {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return { eventId, organizationId }
  }

  /** A transport lives in an active term and leaves no later than the term ends. */
  private assertFits(term: { endsOn: string; isCancelled: boolean }, input: TransportInput) {
    if (term.isCancelled) throw new AppException(HttpStatus.BAD_REQUEST, "TERM_CANCELLED")
    if (input.departureAt && !isDepartureWithinTerm(input.departureAt, term.endsOn)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "TRANSPORT_AFTER_TERM_END", undefined, {
        endsOn: term.endsOn,
      })
    }
  }

  async list(user: Identity, eventId: string): Promise<EventTransport> {
    return this.repository.list(await this.scope(user, eventId))
  }

  async stayChanges(user: Identity, eventId: string, termId: string) {
    return this.repository.stayChanges(await this.scope(user, eventId), termId)
  }

  async termParticipants(
    user: Identity,
    eventId: string,
    termId: string,
  ): Promise<TermTransportParticipants> {
    const term = await this.repository.termParticipants(await this.scope(user, eventId), termId)
    if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const isEditable = isEditWindowOpen(term.endsOn, todayInPrague(new Date()))
    return {
      isEditable,
      participants: term.participants
        .filter(({ status }) => !isEditable || status === "CONFIRMED")
        .map(({ applicationId, name, status, transportId }) => ({
          applicationId,
          name,
          transportId,
          isEditable: isEditable && status === "CONFIRMED",
        })),
    }
  }

  async assignTermTransport(
    user: Identity,
    eventId: string,
    termId: string,
    applicationIds: string[],
    transportId: string,
  ): Promise<void> {
    const scope = await this.scope(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const { term, chosen, today } = await this.assignment(
        scope,
        termId,
        applicationIds,
        transportId,
        tx,
      )
      const changes = term.participants.filter((row) => row.transportId !== transportId)
      if (
        !(await this.repository.assignTermTransport(
          scope,
          termId,
          chosen,
          term.participants,
          changes,
          today,
          editorOf(user),
          tx,
        ))
      ) {
        throw new AppException(HttpStatus.CONFLICT, "TRANSPORT_UNAVAILABLE")
      }
    })
  }

  async previewTermTransportAssignment(
    user: Identity,
    eventId: string,
    termId: string,
    applicationIds: string[],
    transportId: string,
  ): Promise<TermTransportAssignmentPreview> {
    const scope = await this.scope(user, eventId)
    const { term, chosen } = await this.assignment(scope, termId, applicationIds, transportId)
    const taken =
      chosen.capacity === null
        ? 0
        : await this.repository.countTermTransportChoices(scope, termId, transportId)
    return previewTransportAssignment(
      term.participants.map(({ transportId }) => transportId),
      chosen,
      taken,
    )
  }

  private async assignment(
    scope: { eventId: string; organizationId: string },
    termId: string,
    applicationIds: string[],
    transportId: string,
    tx?: Transaction,
  ) {
    const term = await this.repository.termParticipants(scope, termId, tx, applicationIds)
    const chosen = await this.repository.termTransport(scope, termId, transportId, tx)
    if (!term || !chosen || term.participants.length !== applicationIds.length) {
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    }
    const today = todayInPrague(new Date())
    if (!isTransportAssignmentOpen(term.endsOn, today, term.participants)) {
      throw new AppException(HttpStatus.CONFLICT, "TRANSPORT_EDIT_CLOSED")
    }
    return { term, chosen, today }
  }

  async create(
    user: Identity,
    eventId: string,
    termId: string,
    kind: TransportKind,
    raw: Partial<TransportInput>,
  ): Promise<void> {
    const scope = await this.scope(user, eventId)
    const term = await this.repository.findTerm(scope, termId)
    if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const input = this.valid(kind, raw)
    this.assertFits(term, input)
    if (kind === "OWN" && (await this.repository.hasOwn(scope, termId))) {
      throw new AppException(HttpStatus.CONFLICT, "TRANSPORT_OWN_EXISTS")
    }
    await this.repository.create(scope, termId, kind, input)
  }

  private valid(kind: TransportKind, raw: Partial<TransportInput>): TransportInput {
    const input = normalizeInput(kind, raw)
    if (!input) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    if (!isValidCapacity(input.capacity)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "TRANSPORT_CAPACITY_INVALID")
    }
    return input
  }

  async update(
    user: Identity,
    eventId: string,
    id: string,
    raw: Partial<TransportInput>,
  ): Promise<void> {
    const scope = await this.scope(user, eventId)
    const term = await this.repository.termOfTransport(scope, id)
    if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    // The kind of a transport does not change.
    const input = this.valid(term.kind, raw)
    this.assertFits(term, input)
    await this.repository.update(scope, id, input)
  }

  /** With participants on it, the deletion has to be confirmed (they fall back to "not chosen"). */
  async remove(user: Identity, eventId: string, id: string, isConfirmed: boolean): Promise<void> {
    const scope = await this.scope(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const ride = await this.repository.lockForRemoval(tx, scope, id)
      if (!ride) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      const decision = decideTransportRemoval(ride, isConfirmed)
      if (!decision.allowed) {
        throw new AppException(HttpStatus.CONFLICT, "TRANSPORT_HAS_PARTICIPANTS", undefined, {
          count: String(decision.count),
        })
      }
      await this.repository.remove(tx, scope, id, decision.notices)
    })
  }

  async participants(
    user: Identity,
    eventId: string,
    transportId: string,
    forPrint: boolean,
  ): Promise<TransportParticipants> {
    return this.repository.participants(await this.scope(user, eventId), transportId, forPrint)
  }

  /** Someone else's application and a missing one look the same: 403 with no content. */
  async ofApplication(user: Identity, applicationId: string): Promise<ApplicationTransport> {
    return this.found(await this.repository.ofApplication({ userId: user.id }, applicationId))
  }

  async ofApplicationForOrganizer(
    user: Identity,
    applicationId: string,
  ): Promise<ApplicationTransport> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    return this.found(await this.repository.ofApplication({ organizationId }, applicationId))
  }

  private found(result: ApplicationTransport | null): ApplicationTransport {
    if (!result) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not your application")
    return result
  }

  async choose(
    user: Identity,
    applicationId: string,
    termId: string,
    transportId: string,
  ): Promise<void> {
    await this.write({ userId: user.id }, applicationId, termId, transportId)
  }

  /** An organizer of the application's organization chooses it for the participant (#786). */
  async chooseByOrganizer(
    user: Identity,
    applicationId: string,
    termId: string,
    transportId: string,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    await this.write({ organizationId }, applicationId, termId, transportId, editorOf(user))
  }

  private async write(
    scope: ApplicationScope,
    applicationId: string,
    termId: string,
    transportId: string,
    editor?: ReturnType<typeof editorOf>,
  ): Promise<void> {
    const result = await this.repository.choose(scope, applicationId, termId, transportId, editor)
    if (result === "NOT_FOUND") throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    if (result === "CLOSED") throw new AppException(HttpStatus.CONFLICT, "TRANSPORT_EDIT_CLOSED")
  }
}
