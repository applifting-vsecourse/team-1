import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { ChangeRequestService } from "@/modules/applications/services/change-request.service"
import { Attention, computeAttention } from "@/modules/overview/domain/attention"
import { paymentOverview } from "@/modules/overview/domain/payment-overview"
import { ApplicationListRepository } from "@/modules/overview/repositories/application-list.repository"
import {
  EmailDeliveryIssue,
  EmailDeliveryIssueCounts,
  EmailDeliveryIssuesRepository,
} from "@/modules/overview/repositories/email-delivery-issues.repository"
import { PaymentOverviewRepository } from "@/modules/overview/repositories/payment-overview.repository"
import { ridesOverCapacity } from "@/modules/transport/domain/transport"
import { TransportService } from "@/modules/transport/services/transport.service"
import { Identity } from "@/shared/auth/domain/identity"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { Injectable } from "@nestjs/common"

@Injectable()
export class AttentionService {
  constructor(
    private readonly applications: ApplicationListRepository,
    private readonly payments: PaymentOverviewRepository,
    private readonly changeRequests: ChangeRequestService,
    private readonly emailDeliveryIssues: EmailDeliveryIssuesRepository,
    private readonly transport: TransportService,
    private readonly access: OrganizationAccessService,
  ) {}

  async get(
    user: Identity,
    eventId: string,
  ): Promise<
    Attention & {
      emailDeliveryIssues: EmailDeliveryIssueCounts
      transportOverCapacity: ReturnType<typeof ridesOverCapacity>
    }
  > {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const [applications, payments, pending, emailDeliveryIssues, transport] = await Promise.all([
      this.applications.find(eventId, organizationId),
      this.payments.find(eventId, organizationId),
      this.changeRequests.pendingForEvent(user, eventId),
      this.emailDeliveryIssues.count(organizationId, eventId),
      this.transport.list(user, eventId),
    ])
    return {
      ...computeAttention(
        applications,
        paymentOverview(payments.terms, payments.paymentPeriodDays, new Date()),
        pending.length,
      ),
      emailDeliveryIssues,
      transportOverCapacity: ridesOverCapacity(transport, todayInPrague(new Date())),
    }
  }

  async listEmailDeliveryIssues(user: Identity, eventId: string): Promise<EmailDeliveryIssue[]> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.emailDeliveryIssues.list(organizationId, eventId)
  }
}
