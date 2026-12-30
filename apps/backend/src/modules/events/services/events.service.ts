import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { EvaluationMode } from "@/modules/applications/domain/evaluation-mode"
import { freeEventId, isNextEventFree } from "@/modules/applications/domain/event-fee"
import { RegistrationLaunchCommand } from "@/modules/applications/domain/registration-launch"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { RegistrationLaunchService } from "@/modules/applications/services/registration-launch.service"
import {
  isCancellationStartAllowed,
  isValidCancellationStart,
} from "@/modules/events/domain/cancellation-start"
import { normalizeCancellationTerms } from "@/modules/events/domain/cancellation-terms"
import {
  ALL_MODULES_ON,
  EventModules,
  isModuleChangeAllowed,
  newEventModules,
} from "@/modules/events/domain/event-modules"
import {
  addedSections,
  enabledSections,
  newSectionMarkers,
  sectionVisits,
} from "@/modules/events/domain/module-sections"
import { OrganizerEvent, toOrganizerEvent } from "@/modules/events/domain/organizer-event"
import { PaymentPeriodInput, planPaymentPeriodChange } from "@/modules/events/domain/payment-period"
import {
  cleanFileName,
  detectPhotoType,
  missingForCatalog,
  photoProblem,
  PublicPageInput,
} from "@/modules/events/domain/public-page"
import { decideRegistrationPause } from "@/modules/events/domain/registration-pause"
import { EventsRepository } from "@/modules/events/repositories/events.repository"
import { SectionNotificationsRepository } from "@/modules/events/repositories/section-notifications.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { Config } from "@/shared/config/config.service"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { generateToken } from "@/shared/utils/token"
import { HttpStatus, Injectable } from "@nestjs/common"

export type CreateEventInput = {
  /** Which of the organizer's organizations; may be left out when there is only one. */
  organizationId?: string
  name: string
  description?: string
  location?: string
  /** Left out means the base only; the organization's first event gets all of them anyway. */
  modules?: EventModules
}

const blankToNull = (value: string | undefined): string | null => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

@Injectable()
export class EventsService {
  constructor(
    private readonly repository: EventsRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly registration: RegistrationLaunchService,
    private readonly sectionNotifications: SectionNotificationsRepository,
    private readonly config: Config,
  ) {}

  async create(user: Identity, input: CreateEventInput): Promise<OrganizerEvent> {
    const name = input.name.trim()
    if (!name) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")

    const organizationId = await this.resolveOrganizationId(user, input.organizationId)
    if (!(await this.repository.hasBankAccount(organizationId))) {
      throw new AppException(HttpStatus.FORBIDDEN, "ORGANIZATION_PROFILE_INCOMPLETE")
    }
    // Under the organization lock: two first events created at once must not both get every module.
    const event = await this.unitOfWork.forOrganization(organizationId, async (tx) => {
      const organization = await this.repository.findOrganizationEvents(tx, organizationId)
      const isFree = isNextEventFree(organization, this.config.freeFirstEventFrom)
      return this.repository.create(tx, {
        organizationId,
        name,
        description: blankToNull(input.description),
        location: blankToNull(input.location),
        publicToken: generateToken(),
        modules: newEventModules(isFree, input.modules),
      })
    })
    return toOrganizerEvent(event, new Date(), this.config.freeFirstEventFrom)
  }

  async list(user: Identity): Promise<OrganizerEvent[]> {
    const organizationIds = await this.organizationAccess.getOrganizationIds(user)
    await this.registration.launchDue({ organizationId: { in: organizationIds } })
    const events = await this.repository.findByOrganizations(organizationIds)
    const now = new Date()
    return events.map((event) => toOrganizerEvent(event, now, this.config.freeFirstEventFrom))
  }

  async get(user: Identity, eventId: string): Promise<OrganizerEvent> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.registration.launchDue({ id: eventId })
    const event = await this.repository.findById(eventId)
    if (!event) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    const history = await this.sectionNotifications.history(eventId, user.id)
    return {
      ...toOrganizerEvent(event, new Date(), this.config.freeFirstEventFrom),
      ...sectionVisits(event.modules, history),
    }
  }

  async changeRegistration(
    user: Identity,
    eventId: string,
    command: RegistrationLaunchCommand,
  ): Promise<OrganizerEvent> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.registration.change(eventId, command)
    return this.get(user, eventId)
  }

  async setRegistrationPause(
    user: Identity,
    eventId: string,
    isPaused: boolean,
    note?: string,
  ): Promise<void> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const event = await this.repository.findRegistrationPauseState(tx, eventId, organizationId)
      if (!event) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
      const decision = decideRegistrationPause(event, { isPaused, note }, user.name, new Date())
      if (decision.kind === "notLaunched") {
        throw new AppException(HttpStatus.CONFLICT, "REGISTRATION_NOT_LAUNCHED")
      }
      if (decision.kind === "save") {
        await this.repository.setRegistrationPause(tx, eventId, organizationId, decision.pause)
      }
    })
  }

  async readSection(user: Identity, eventId: string, section: string): Promise<void> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const state = await this.repository.findModulesState(tx, eventId)
      if (!state) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
      const active = enabledSections(state.modules).find((key) => key === section)
      if (!active) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
      await this.sectionNotifications.markRead(tx, eventId, user.id, active)
    })
  }

  /** Before the application link opens only; afterwards 409 (US-101). */
  async setEvaluationMode(
    user: Identity,
    eventId: string,
    mode: EvaluationMode,
  ): Promise<OrganizerEvent> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.repository.setEvaluationMode(eventId, organizationId, mode)
    return this.get(user, eventId)
  }

  /**
   * An application locks enabled modules (D-320), as does a free event for an organization
   * created since the offer began. The shared event lock orders module changes and submissions.
   */
  async setModules(
    user: Identity,
    eventId: string,
    modules: EventModules,
  ): Promise<OrganizerEvent> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const state = await this.repository.findModulesState(tx, eventId)
      if (!state) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
      const isFree =
        freeEventId(state.organizationEvents, this.config.freeFirstEventFrom) === eventId
      const { applicationCount } = state
      const isBilled = state.billingStatus !== "UNBILLED"
      if (!isModuleChangeAllowed(state.modules, modules, { applicationCount, isFree, isBilled })) {
        throw new AppException(
          HttpStatus.CONFLICT,
          isBilled
            ? "BILLED_EVENT_MODULE_LOCKED"
            : isFree
              ? "FREE_EVENT_MODULE_LOCKED"
              : "EVENT_MODULE_LOCKED",
        )
      }
      await this.switchModules(tx, { organizationId, eventId }, state.modules, modules)
    })
    return this.get(user, eventId)
  }

  async setCancellationStart(
    user: Identity,
    eventId: string,
    cancellationStartsOn: string | null,
  ): Promise<OrganizerEvent> {
    if (cancellationStartsOn !== null && !isValidCancellationStart(cancellationStartsOn)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const today = todayInPrague(new Date()).toISOString().slice(0, 10)
    const event = await this.get(user, eventId)
    // An unchanged day (even a lapsed one) is not written again: a concurrent change made after
    // the read above must not be overwritten with the older value.
    if (cancellationStartsOn === event.cancellationStartsOn) return event
    if (!isCancellationStartAllowed(cancellationStartsOn, event.cancellationStartsOn, today)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "CANCELLATION_START_IN_PAST")
    }
    await this.repository.setCancellationStart(eventId, organizationId, cancellationStartsOn)
    return this.get(user, eventId)
  }

  async setPaymentPeriod(
    user: Identity,
    eventId: string,
    input: PaymentPeriodInput,
  ): Promise<OrganizerEvent> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.repository.findPaymentPeriod(tx, eventId, organizationId)
      if (current === null) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      // Confirmations taking the same lock keep the setting in effect when they were written.
      const now = new Date()
      const today = todayInPrague(now).toISOString().slice(0, 10)
      const change = planPaymentPeriodChange(current.days, current.terms, input, today)
      if ("error" in change) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          change.error,
          undefined,
          change.latest ? { latest: change.latest } : undefined,
        )
      }
      if (
        change.days ||
        change.dates.length ||
        change.isPaymentDateFixed !== current.isPaymentDateFixed
      ) {
        await this.repository.savePaymentPeriod(tx, eventId, organizationId, change, now)
      }
    })
    return this.get(user, eventId)
  }

  async setCancellationTerms(
    user: Identity,
    eventId: string,
    cancellationTerms: string,
  ): Promise<OrganizerEvent> {
    const text = normalizeCancellationTerms(cancellationTerms)
    if (text === null) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.repository.setCancellationTerms(eventId, organizationId, text)
    return this.get(user, eventId)
  }

  async updatePublicPage(
    user: Identity,
    eventId: string,
    input: Partial<PublicPageInput>,
  ): Promise<OrganizerEvent> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const changes: Partial<PublicPageInput> = {
      ...(input.name !== undefined && { name: input.name.trim() }),
      ...(input.description !== undefined && {
        description: blankToNull(input.description ?? undefined),
      }),
      ...(input.location !== undefined && { location: blankToNull(input.location ?? undefined) }),
      ...(input.contactEmail !== undefined && {
        contactEmail: blankToNull(input.contactEmail ?? undefined),
      }),
      ...(input.contactPhone !== undefined && {
        contactPhone: blankToNull(input.contactPhone ?? undefined),
      }),
      ...(input.publishedInCatalog !== undefined && {
        publishedInCatalog: input.publishedInCatalog,
      }),
    }
    if (changes.name === "") throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")

    // Validate the merged page under the same event lock as the write, so concurrent
    // publishing and clearing of a catalog field cannot leave an incomplete listing.
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.repository.findPublicPage(tx, eventId, organizationId)
      if (!current) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      const page = { ...current, ...changes }
      if (page.publishedInCatalog && missingForCatalog(page).length > 0) {
        throw new AppException(HttpStatus.BAD_REQUEST, "PUBLIC_PAGE_INCOMPLETE")
      }
      if (Object.keys(changes).length > 0) {
        await this.repository.updatePublicPage(tx, eventId, organizationId, changes)
      }
    })
    return this.get(user, eventId)
  }

  /** Stores the one photo of the public page; the bytes decide the type, not the client. */
  async savePhoto(
    user: Identity,
    eventId: string,
    data: unknown,
    fileName: string | undefined,
  ): Promise<OrganizerEvent> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const bytes = Buffer.isBuffer(data) ? data : Buffer.alloc(0)
    const problem = photoProblem(bytes)
    if (problem === "TOO_LARGE")
      throw new AppException(HttpStatus.PAYLOAD_TOO_LARGE, "PHOTO_TOO_LARGE")
    const contentType = detectPhotoType(bytes)
    if (problem || !contentType)
      throw new AppException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "PHOTO_INVALID_TYPE")
    await this.repository.savePhoto(eventId, {
      fileName: cleanFileName(fileName, contentType),
      contentType,
      data: bytes,
    })
    return this.get(user, eventId)
  }

  /** Removes the photo of the public page; an event without one stays as it is. */
  async deletePhoto(user: Identity, eventId: string): Promise<OrganizerEvent> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.repository.deletePhoto(eventId)
    return this.get(user, eventId)
  }

  async getPhoto(
    user: Identity,
    eventId: string,
  ): Promise<{ contentType: string; data: Uint8Array }> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const photo = await this.repository.findPhoto(eventId)
    if (!photo) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return photo
  }

  /**
   * Only an event without applications can be deleted. For organizations created since the
   * offer began, deletion can make the oldest remaining event free and enables all its modules
   * in the same transaction.
   */
  async delete(user: Identity, eventId: string): Promise<void> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const deleted = await this.unitOfWork.forOrganization(organizationId, async (tx) => {
      if (!(await this.repository.deleteWithoutApplications(tx, eventId))) return false
      await this.sectionNotifications.removeForEvent(tx, eventId)
      const nextFreeId = freeEventId(
        await this.repository.findOrganizationEvents(tx, organizationId),
        this.config.freeFirstEventFrom,
      )
      // `setModules` locks only the event: its change must be committed before the state is read.
      if (nextFreeId) await this.repository.lock(tx, nextFreeId)
      const state = nextFreeId && (await this.repository.findModulesState(tx, nextFreeId))
      if (state) {
        const scope = { organizationId, eventId: nextFreeId }
        await this.switchModules(tx, scope, state.modules, ALL_MODULES_ON)
      }
      return true
    })
    if (deleted) return
    if (!(await this.repository.findById(eventId)))
      throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    throw new AppException(HttpStatus.CONFLICT, "EVENT_HAS_APPLICATIONS")
  }

  /** Saves the modules and marks the menu items they add as new for the organizers. */
  private async switchModules(
    tx: Transaction,
    { organizationId, eventId }: { organizationId: string; eventId: string },
    current: EventModules,
    next: EventModules,
  ): Promise<void> {
    await this.repository.saveModules(tx, eventId, next)
    const sections = addedSections(current, next)
    if (!sections.length) return
    const members = await this.sectionNotifications.findMembers(tx, organizationId)
    const markers = newSectionMarkers(members, sections)
    await this.sectionNotifications.insertMarkers(tx, eventId, markers)
  }

  private async resolveOrganizationId(user: Identity, requested?: string): Promise<string> {
    if (requested) {
      await this.organizationAccess.assertCanAccessOrganization(user, requested)
      return requested
    }
    const organizationIds = await this.organizationAccess.getOrganizationIds(user)
    if (organizationIds.length !== 1) {
      // No membership is a 403, several without a choice is a bad request.
      if (organizationIds.length === 0) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    return organizationIds[0]
  }
}
