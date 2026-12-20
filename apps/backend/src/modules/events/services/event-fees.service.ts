import {
  AdminFeeEvent,
  AdminFees,
  computeEventFee,
  countFeeParticipants,
  EventFee,
  FeeApplication,
  firstBilledCancelledTermStart,
  firstEventId,
  groupAdminFees,
} from "@/modules/applications/domain/event-fee"
import { EventModules } from "@/modules/events/domain/event-modules"
import {
  EventFeesRepository,
  FeeEventHead,
} from "@/modules/events/repositories/event-fees.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

/** The first event of each organization among `heads`, which must hold all of its events. */
function firstEventIds(heads: FeeEventHead[]): Set<string> {
  const byOrganization = new Map<string, FeeEventHead[]>()
  for (const head of heads) {
    const events = byOrganization.get(head.organizationId) ?? []
    events.push(head)
    byOrganization.set(head.organizationId, events)
  }
  const ids = [...byOrganization.values()].map((events) => firstEventId(events))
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
  firstIds: Set<string>,
): Omit<OrganizationFeeEvent, "firstTermStartsOn"> {
  return {
    eventId: head.id,
    name: head.name,
    ...computeEventFee({
      modules: head.modules,
      participants: countFeeParticipants(applications),
      isFirstEventOfOrganization: firstIds.has(head.id),
    }),
  }
}

@Injectable()
export class EventFeesService {
  constructor(
    private readonly repository: EventFeesRepository,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async forEvent(user: Identity, eventId: string): Promise<EventFee> {
    return computeEventFee(await this.eventFeeInput(user, eventId))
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
    const heads = await this.repository.findHeads(organizationId)
    const head = heads.find((candidate) => candidate.id === eventId)
    if (!head) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    const applications = (await this.repository.findApplicationTerms([eventId])).get(eventId) ?? []
    return {
      modules: head.modules,
      participants: countFeeParticipants(applications),
      isFirstEventOfOrganization: firstEventIds(heads).has(eventId),
    }
  }

  /** Events whose first term starts within `from`–`to` (ISO dates, both included). */
  async forPeriod(from: string, to: string): Promise<AdminFees> {
    if (from > to) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    const heads = await this.repository.findHeads()
    const firstIds = firstEventIds(heads)
    // A cancelled term that still carries a fee keeps its event in the period it started in, even
    // when a later term is still on offer. Only events with a cancelled term need weighing.
    const applications = await this.repository.findApplicationTerms(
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
    for (const [eventId, list] of await this.repository.findApplicationTerms(missing)) {
      applications.set(eventId, list)
    }
    return groupAdminFees(
      inPeriod.map(({ head, firstTermStartsOn }) => ({
        ...feeEvent(head, applications.get(head.id) ?? [], firstIds),
        organizationId: head.organizationId,
        organizationName: head.organizationName,
        firstTermStartsOn,
      })),
    )
  }

  async byOrganization(organizationId?: string): Promise<Map<string, OrganizationFeeEvent[]>> {
    const heads = await this.repository.findHeads(organizationId)
    const firstIds = firstEventIds(heads)
    const applications = await this.repository.findApplicationTerms(heads.map((head) => head.id))
    const eventsByOrganization = new Map<string, OrganizationFeeEvent[]>()
    for (const head of heads) {
      const events = eventsByOrganization.get(head.organizationId) ?? []
      const terms = applications.get(head.id) ?? []
      events.push({
        ...feeEvent(head, terms, firstIds),
        firstTermStartsOn: firstFeeTerm(head, terms),
      })
      eventsByOrganization.set(head.organizationId, events)
    }
    return eventsByOrganization
  }
}
