import {
  AdminOrganizationsRepository,
  OrganizationHead,
} from "@/modules/events/repositories/admin-organizations.repository"
import {
  EventFeesService,
  OrganizationFeeEvent,
} from "@/modules/events/services/event-fees.service"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"

type OrganizationSummary = Omit<OrganizationHead, "createdAt"> & {
  createdAt: string
  eventCount: number
  participants: number
  feeCzk: number
}
type OrganizationDetail = OrganizationSummary & { events: OrganizationFeeEvent[] }

function summarize(
  organization: OrganizationHead,
  events: OrganizationFeeEvent[],
): OrganizationSummary {
  return {
    ...organization,
    createdAt: organization.createdAt.toISOString(),
    eventCount: events.length,
    participants: events.reduce((sum, event) => sum + event.participants, 0),
    feeCzk: events.reduce((sum, event) => sum + event.feeCzk, 0),
  }
}

@Injectable()
export class AdminOrganizationsService {
  constructor(
    private readonly organizations: AdminOrganizationsRepository,
    private readonly fees: EventFeesService,
  ) {}

  async list(): Promise<OrganizationSummary[]> {
    const [organizations, events] = await Promise.all([
      this.organizations.find(),
      this.fees.byOrganization(),
    ])
    return organizations
      .map((organization) => summarize(organization, events.get(organization.organizationId) ?? []))
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "cs") || a.organizationId.localeCompare(b.organizationId),
      )
  }

  async detail(organizationId: string): Promise<OrganizationDetail> {
    const [organization] = await this.organizations.find(organizationId)
    if (!organization) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")

    const events = (await this.fees.byOrganization(organizationId)).get(organizationId) ?? []
    events.sort(
      (a, b) =>
        (a.firstTermStartsOn ?? "9999").localeCompare(b.firstTermStartsOn ?? "9999") ||
        a.name.localeCompare(b.name, "cs") ||
        a.eventId.localeCompare(b.eventId),
    )
    return { ...summarize(organization, events), events }
  }
}
