import {
  AdminFeeEvent,
  AdminFees,
  applyFeeSnapshot,
  computeEventFee,
  countFeeParticipants,
  EventFee,
  FeeApplication,
  firstBilledCancelledTermStart,
  freeEventId,
  groupAdminFees,
  OrganizationEvents,
  wasConfirmed,
} from "@/modules/applications/domain/event-fee"
import { EventModules } from "@/modules/events/domain/event-modules"
import {
  EventFeesRepository,
  FeeEventHead,
} from "@/modules/events/repositories/event-fees.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { Config } from "@/shared/config/config.service"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

/** The free event of each eligible organization among `heads`, which must hold all of its events. */
function freeEventIds(heads: FeeEventHead[], rollout: string): Set<string> {
  const byOrganization = new Map<string, OrganizationEvents>()
  for (const head of heads) {
    const organization = byOrganization.get(head.organizationId) ?? {
      createdAt: head.organizationCreatedAt,
      events: [],
    }
    organization.events.push(head)
    byOrganization.set(head.organizationId, organization)
  }
  const ids = [...byOrganization.values()].map((org) => freeEventId(org, rollout))
  return new Set(ids.filter((id): id is string => id !== null))
}

export type OrganizationFeeEvent = Omit<AdminFeeEvent, "firstTermStartsOn"> & {
  firstTermStartsOn: string | null
}

function firstFeeTerm(head: FeeEventHead, applications: FeeApplication[]): string | null {
  const billed = head.hasCancelledTerm ? firstBilledCancelledTermStart(applications) : null
  const start =
    billed && (!head.firstTermStartsOn || billed < head.firstTermStartsOn)
      ? billed
      : head.firstTermStartsOn
  return start ? isoDate(start) : null
}

function feeEvent(
  head: FeeEventHead,
  applications: FeeApplication[],
  freeIds: Set<string>,
): Omit<OrganizationFeeEvent, "firstTermStartsOn"> {
  return {
    eventId: head.id,
    name: head.name,
    ...applyFeeSnapshot(
      computeEventFee({
        modules: head.modules,
        participants: countFeeParticipants(applications),
        isFree: freeIds.has(head.id),
      }),
      head,
    ),
  }
}

@Injectable()
export class EventFeesService {
  constructor(
    private readonly repository: EventFeesRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly config: Config,
  ) {}

  async forEvent(user: Identity, eventId: string): Promise<EventFee> {
    return computeEventFee(await this.eventFeeInput(user, eventId))
  }

  /** The fee as it stands now, for the platform side (no organization check). */
  async feeOfEvent(eventId: string): Promise<EventFee> {
    const organizationId = await this.repository.findOrganizationId(eventId)
    if (!organizationId) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return computeEventFee(await this.feeInput(organizationId, eventId))
  }

  async forEventPreview(
    user: Identity,
    eventId: string,
    modules: EventModules,
  ): Promise<{ current: EventFee; proposed: EventFee }> {
    const input = await this.eventFeeInput(user, eventId)
    return {
      current: computeEventFee(input),
      proposed: computeEventFee({ ...input, modules }),
    }
  }

  private async eventFeeInput(user: Identity, eventId: string) {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    return this.feeInput(organizationId, eventId)
  }

  private async feeInput(organizationId: string, eventId: string) {
    const heads = await this.repository.findHeads(organizationId)
    const head = heads.find((candidate) => candidate.id === eventId)
    if (!head) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    const applications = (await this.findApplicationTerms([eventId])).get(eventId) ?? []
    return {
      modules: head.modules,
      participants: countFeeParticipants(applications),
      isFree: freeEventIds(heads, this.config.freeFirstEventFrom).has(eventId),
    }
  }

  private async findApplicationTerms(eventIds: string[]): Promise<Map<string, FeeApplication[]>> {
    const byEvent = new Map<string, FeeApplication[]>(eventIds.map((id) => [id, []]))
    const facts = await this.repository.findApplicationTermFacts(eventIds)
    // Applications that were never confirmed contribute nothing. A formerly confirmed
    // term can affect another application by the same participant, so keep its identity.
    const relevant = facts
      .map(({ terms, ...application }) => ({ ...application, terms: terms.filter(wasConfirmed) }))
      .filter(({ terms }) => terms.length > 0)
    const identities = await this.repository.findApplicationIdentities(relevant.map(({ id }) => id))
    for (const { id, eventId, terms } of relevant) {
      const identity = identities.get(id)
      if (identity) byEvent.get(eventId)?.push({ ...identity, terms })
    }
    return byEvent
  }

  /** Events whose first term starts within `from`–`to` (ISO dates, both included). */
  async forPeriod(from: string, to: string): Promise<AdminFees> {
    if (from > to) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    const heads = await this.repository.findHeads()
    const freeIds = freeEventIds(heads, this.config.freeFirstEventFrom)
    // A cancelled term that still carries a fee keeps its event in the period it started in, even
    // when a later term is still on offer. Only events with a cancelled term need weighing.
    const applications = await this.findApplicationTerms(
      heads.filter((head) => head.hasCancelledTerm).map((head) => head.id),
    )
    const inPeriod = heads.flatMap((head) => {
      const firstTermStartsOn = firstFeeTerm(head, applications.get(head.id) ?? [])
      return firstTermStartsOn !== null && firstTermStartsOn >= from && firstTermStartsOn <= to
        ? [{ head, firstTermStartsOn }]
        : []
    })
    const missing = inPeriod
      .filter(({ head }) => !applications.has(head.id))
      .map(({ head }) => head.id)
    for (const [eventId, list] of await this.findApplicationTerms(missing)) {
      applications.set(eventId, list)
    }
    return groupAdminFees(
      inPeriod.map(({ head, firstTermStartsOn }) => ({
        ...feeEvent(head, applications.get(head.id) ?? [], freeIds),
        organizationId: head.organizationId,
        organizationName: head.organizationName,
        firstTermStartsOn,
      })),
    )
  }

  async byOrganization(organizationId?: string): Promise<Map<string, OrganizationFeeEvent[]>> {
    const heads = await this.repository.findHeads(organizationId)
    const freeIds = freeEventIds(heads, this.config.freeFirstEventFrom)
    const eventsByOrganization = new Map<string, OrganizationFeeEvent[]>()
    // Calculate exact fees with the participant identity rules in the domain while keeping
    // the platform-wide list from materializing application history for every event at once.
    const batchSize = 25
    for (let offset = 0; offset < heads.length; offset += batchSize) {
      const batch = heads.slice(offset, offset + batchSize)
      const applications = await this.findApplicationTerms(batch.map(({ id }) => id))
      for (const head of batch) {
        const events = eventsByOrganization.get(head.organizationId) ?? []
        const terms = applications.get(head.id) ?? []
        events.push({
          ...feeEvent(head, terms, freeIds),
          firstTermStartsOn: firstFeeTerm(head, terms),
        })
        eventsByOrganization.set(head.organizationId, events)
      }
    }
    return eventsByOrganization
  }
}
