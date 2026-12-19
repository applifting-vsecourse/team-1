import {
  AdminFees,
  computeEventFee,
  countFeeParticipants,
  EventFee,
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
    byOrganization.set(head.organizationId, [
      ...(byOrganization.get(head.organizationId) ?? []),
      head,
    ])
  }
  const ids = [...byOrganization.values()].map((events) => firstEventId(events))
  return new Set(ids.filter((id): id is string => id !== null))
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
    const startOf = (head: FeeEventHead): Date | null => {
      const billed = firstBilledCancelledTermStart(applications.get(head.id) ?? [])
      if (!head.firstTermStartsOn) return billed
      return billed && billed < head.firstTermStartsOn ? billed : head.firstTermStartsOn
    }
    const inPeriod = heads.filter((head) => {
      const start = startOf(head)
      return start !== null && isoDate(start) >= from && isoDate(start) <= to
    })
    const missing = inPeriod.filter((head) => !applications.has(head.id)).map((head) => head.id)
    for (const [eventId, list] of await this.repository.findApplicationTerms(missing)) {
      applications.set(eventId, list)
    }
    const events = inPeriod.map((head) => ({
      head,
      participants: countFeeParticipants(applications.get(head.id) ?? []),
    }))
    return groupAdminFees(
      events.map(({ head, participants }) => ({
        organizationId: head.organizationId,
        organizationName: head.organizationName,
        eventId: head.id,
        name: head.name,
        firstTermStartsOn: isoDate(startOf(head) as Date),
        ...computeEventFee({
          modules: head.modules,
          participants,
          isFirstEventOfOrganization: firstIds.has(head.id),
        }),
      })),
    )
  }
}
