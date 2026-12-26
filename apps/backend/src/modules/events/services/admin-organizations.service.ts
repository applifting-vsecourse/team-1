import { sumEventFees } from "@/modules/applications/domain/event-fee"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { BillingField, missingBillingFields } from "@/modules/events/domain/billing-details"
import {
  BillingTerm,
  canBill,
  EventBillingStatus,
  lastTermEnd,
} from "@/modules/events/domain/event-billing"
import {
  AdminOrganizationsRepository,
  OrganizationHead,
} from "@/modules/events/repositories/admin-organizations.repository"
import {
  EventBillingRepository,
  StoredBilling,
} from "@/modules/events/repositories/event-billing.repository"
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
  /** What the invoice cannot do without; empty when the details are complete. */
  missingBilling: BillingField[]
}

/** The settlement of one event in the admin's list; „—“ for a free event (D-349). */
export type AdminEventBilling = {
  status: EventBillingStatus
  /** The day it was billed or, once paid, the day it was paid. */
  date: string | null
  invoiceNumber: string | null
  totalCzk: number | null
  /** „Označit jako vyúčtované“ is offered: ended, not free, not billed yet. */
  canBill: boolean
}
type AdminOrganizationEvent = OrganizationFeeEvent & { billing: AdminEventBilling | null }
type OrganizationDetail = OrganizationSummary & { events: AdminOrganizationEvent[] }

function summarize(
  organization: OrganizationHead,
  events: OrganizationFeeEvent[],
): OrganizationSummary {
  return {
    ...organization,
    createdAt: organization.createdAt.toISOString(),
    eventCount: events.length,
    ...sumEventFees(events),
    missingBilling: missingBillingFields(organization.billingDetails),
  }
}

/** A billed fee stays as it was stored, whatever the participants do afterwards (D-368). */
function withBilling(
  event: OrganizationFeeEvent,
  stored: (StoredBilling & { terms: BillingTerm[] }) | undefined,
  now: Date,
): AdminOrganizationEvent {
  if (!stored || event.isFree) return { ...event, billing: null }
  const base =
    stored.status !== "UNBILLED" && stored.amounts && stored.participants !== null
      ? {
          ...event,
          participants: stored.participants,
          pricePerParticipantCzk: stored.pricePerParticipantCzk ?? event.pricePerParticipantCzk,
          feeCzk: stored.amounts.baseCzk,
        }
      : event
  const settled = stored.status === "PAID" ? stored.paidAt : stored.billedAt
  return {
    ...base,
    billing: {
      status: stored.status,
      date: settled ? todayInPrague(settled).toISOString().slice(0, 10) : null,
      invoiceNumber: stored.invoiceNumber,
      totalCzk: stored.amounts?.totalCzk ?? null,
      canBill: canBill({
        status: stored.status,
        isFree: event.isFree,
        lastTermEndsOn: lastTermEnd(stored.terms),
        today: todayInPrague(now),
      }),
    },
  }
}

@Injectable()
export class AdminOrganizationsService {
  constructor(
    private readonly organizations: AdminOrganizationsRepository,
    private readonly fees: EventFeesService,
    private readonly billing: EventBillingRepository,
  ) {}

  async list(): Promise<OrganizationSummary[]> {
    const [organizations, events, billing] = await Promise.all([
      this.organizations.find(),
      this.fees.byOrganization(),
      this.billing.findForOrganization(),
    ])
    const now = new Date()
    return organizations
      .map((organization) =>
        summarize(
          organization,
          (events.get(organization.organizationId) ?? []).map((event) =>
            withBilling(event, billing.get(event.eventId), now),
          ),
        ),
      )
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "cs") || a.organizationId.localeCompare(b.organizationId),
      )
  }

  async detail(organizationId: string): Promise<OrganizationDetail> {
    const [organization] = await this.organizations.find(organizationId)
    if (!organization) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")

    const [byOrganization, billing] = await Promise.all([
      this.fees.byOrganization(organizationId),
      this.billing.findForOrganization(organizationId),
    ])
    const now = new Date()
    const events = (byOrganization.get(organizationId) ?? []).map((event) =>
      withBilling(event, billing.get(event.eventId), now),
    )
    events.sort(
      (a, b) =>
        (a.firstTermStartsOn ?? "9999").localeCompare(b.firstTermStartsOn ?? "9999") ||
        a.name.localeCompare(b.name, "cs") ||
        a.eventId.localeCompare(b.eventId),
    )
    return { ...summarize(organization, events), events }
  }
}
