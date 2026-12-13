import {
  AdminFees,
  computeEventFee,
  countFeeParticipants,
  EventFee,
  firstEventId,
  groupAdminFees,
} from "@/modules/applications/domain/event-fee"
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
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const heads = await this.repository.findHeads(organizationId)
    const head = heads.find((candidate) => candidate.id === eventId)
    if (!head) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    const applications = (await this.repository.findApplicationTerms([eventId])).get(eventId) ?? []
    return computeEventFee({
      modules: head.modules,
      participants: countFeeParticipants(applications),
      isFirstEventOfOrganization: firstEventIds(heads).has(eventId),
    })
  }

  /** Events whose first term starts within `from`–`to` (ISO dates, both included). */
  async forPeriod(from: string, to: string): Promise<AdminFees> {
    if (from > to) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    const heads = await this.repository.findHeads()
    const firstIds = firstEventIds(heads)
    const startOf = (head: FeeEventHead) =>
      head.firstTermStartsOn ?? head.firstCancelledTermStartsOn
    const inPeriod = heads.filter((head) => {
      const start = startOf(head)
      return start !== null && isoDate(start) >= from && isoDate(start) <= to
    })
    const applications = await this.repository.findApplicationTerms(inPeriod.map((head) => head.id))
    const events = inPeriod.map((head) => ({
      head,
      participants: countFeeParticipants(applications.get(head.id) ?? []),
    }))
    return groupAdminFees(
      events
        // An event with only cancelled terms is listed for the fee that is still due on them.
        .filter(({ head, participants }) => head.firstTermStartsOn !== null || participants > 0)
        .map(({ head, participants }) => ({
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
