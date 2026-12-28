import { UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  BillingDetails,
  billingDetailsError,
  BillingField,
  missingBillingFields,
  normalizeBillingDetails,
  toInvoiceCustomer,
} from "@/modules/events/domain/billing-details"
import { EventBillingRepository } from "@/modules/events/repositories/event-billing.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

export type OrganizationBillingDetails = BillingDetails & { missing: BillingField[] }

/** The billing details of an organization, filled in by its organizers (D-368). */
@Injectable()
export class OrganizationBillingService {
  constructor(
    private readonly repository: EventBillingRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async get(user: Identity, organizationId: string): Promise<OrganizationBillingDetails> {
    await this.organizationAccess.assertCanAccessOrganization(user, organizationId)
    return withMissing(await this.repository.findOrganizationDetails(organizationId))
  }

  /** Only the format is checked; every part may stay empty, and any organizer may save. */
  async save(
    user: Identity,
    organizationId: string,
    input: Partial<BillingDetails>,
  ): Promise<OrganizationBillingDetails> {
    await this.organizationAccess.assertCanAccessOrganization(user, organizationId)
    const details = normalizeBillingDetails(input)
    const error = billingDetailsError(details)
    if (error) throw new AppException(HttpStatus.BAD_REQUEST, error)

    await this.unitOfWork.forOrganization(organizationId, async (tx) => {
      await this.repository.saveOrganizationDetails(tx, organizationId, details)
      // An invoice issued before the details were complete takes them the first time they are.
      const customer = toInvoiceCustomer(details)
      if (customer) await this.repository.fillMissingCustomers(tx, organizationId, customer)
    })
    return withMissing(details)
  }
}

function withMissing(details: BillingDetails): OrganizationBillingDetails {
  return { ...details, missing: missingBillingFields(details) }
}
