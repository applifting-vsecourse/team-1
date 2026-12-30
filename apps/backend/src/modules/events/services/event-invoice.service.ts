import { Locale } from "@/core/email/locale"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { toBillingSummary } from "@/modules/events/domain/billing-summary"
import { EventBillingRepository } from "@/modules/events/repositories/event-billing.repository"
import { InvoicePdfService } from "@/modules/events/services/invoice-pdf.service"
import { Identity } from "@/shared/auth/domain/identity"
import { Config } from "@/shared/config/config.service"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { paymentSpayd } from "@/shared/payment-qr/payment-qr"
import { HttpStatus, Injectable } from "@nestjs/common"

/** The invoice of a billed event for its organizers (D-373). */
@Injectable()
export class EventInvoiceService {
  constructor(
    private readonly repository: EventBillingRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly pdf: InvoicePdfService,
    private readonly config: Config,
  ) {}

  async download(
    user: Identity,
    eventId: string,
    locale: Locale,
  ): Promise<{ fileName: string; content: Buffer }> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const event = await this.repository.findStateOf(eventId)
    if (!event) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    const { billing } = event
    const { invoiceNumber, billedAt, dueOn, amounts, participants, pricePerParticipantCzk } =
      billing
    if (
      billing.status === "UNBILLED" ||
      !invoiceNumber ||
      !billedAt ||
      !dueOn ||
      !amounts ||
      participants === null ||
      pricePerParticipantCzk === null
    ) {
      throw new AppException(HttpStatus.CONFLICT, "EVENT_NOT_BILLED")
    }
    // Only a billed invoice whose customer is known can be handed out (D-374).
    if (!billing.customer) {
      throw new AppException(HttpStatus.CONFLICT, "INVOICE_DETAILS_MISSING", undefined, {
        missing: toBillingSummary(billing, event.organizationDetails).missingDetails.join(","),
      })
    }
    const content = await this.pdf.render({
      invoiceNumber,
      eventName: event.name,
      issuedOn: todayInPrague(billedAt),
      dueOn,
      participants,
      pricePerParticipantCzk,
      amounts,
      customer: billing.customer,
      supplierBankAccount: this.config.togenaBankAccount,
      spayd: paymentSpayd({
        bankAccount: this.config.togenaBankAccount,
        amountCzk: amounts.totalCzk,
        variableSymbol: invoiceNumber,
        message: event.name,
      }),
      locale,
    })
    return { fileName: `faktura-${invoiceNumber}.pdf`, content }
  }
}
