import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { EventFee } from "@/modules/applications/domain/event-fee"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { toInvoiceCustomer } from "@/modules/events/domain/billing-details"
import { BillingSummary, toBillingSummary } from "@/modules/events/domain/billing-summary"
import {
  billError,
  invoiceAmounts,
  invoiceDueOn,
  invoiceNumber,
  lastTermEnd,
  payError,
} from "@/modules/events/domain/event-billing"
import {
  BillingEventState,
  EventBillingRepository,
} from "@/modules/events/repositories/event-billing.repository"
import { EventFeesRepository } from "@/modules/events/repositories/event-fees.repository"
import { EventsRepository } from "@/modules/events/repositories/events.repository"
import { EventFeesService } from "@/modules/events/services/event-fees.service"
import { Config } from "@/shared/config/config.service"
import { AppException } from "@/shared/errors/app.exception"
import { paymentSpayd } from "@/shared/payment-qr/payment-qr"
import { HttpStatus, Injectable } from "@nestjs/common"

export type OrganizerFee = {
  fee: EventFee
  billing: BillingSummary & {
    /** The account to pay to; the same for every invoice. */
    bankAccount: string
    /** QR Platba of the total with the invoice number as variable symbol; only while unpaid. */
    paymentSpayd: string | null
  }
}

/** Settlement of the platform fee of an event, done by the platform admin (D-368, D-373, D-374). */
@Injectable()
export class EventBillingService {
  constructor(
    private readonly repository: EventBillingRepository,
    private readonly fees: EventFeesService,
    private readonly feeRepository: EventFeesRepository,
    private readonly events: EventsRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly config: Config,
  ) {}

  /**
   * Stores the fee, gives the invoice number and the due day and locks the modules, all in one
   * transaction under the event lock: of two admins only one gets through, and a failure leaves
   * no gap in the numbers.
   */
  async markBilled(eventId: string, expectedFeeCzk: number): Promise<BillingSummary> {
    const organizationId = await this.feeRepository.findOrganizationId(eventId)
    if (!organizationId) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    // Match the lock order of billing-detail edits so the first complete address cannot be missed.
    return this.unitOfWork.forOrganization(organizationId, async (tx) => {
      await this.events.lock(tx, eventId)
      const now = new Date()
      const event = await this.load(tx, eventId)
      // Read under the event lock: an application that was being submitted has committed by now.
      const fee = await this.fees.feeOfEvent(eventId)
      const today = todayInPrague(now)
      const error = billError({
        status: event.billing.status,
        isFree: fee.isFree,
        lastTermEndsOn: lastTermEnd(event.terms),
        today,
      })
      if (error) throw new AppException(HttpStatus.CONFLICT, error)

      if (fee.feeCzk !== expectedFeeCzk) {
        throw new AppException(HttpStatus.CONFLICT, "BILLING_FEE_CHANGED")
      }
      const sequence = await this.repository.nextInvoiceSequence(tx, today.getUTCFullYear())
      const update = {
        billedAt: now,
        dueOn: invoiceDueOn(today),
        invoiceNumber: invoiceNumber(today.getUTCFullYear(), sequence),
        participants: fee.participants,
        pricePerParticipantCzk: fee.pricePerParticipantCzk,
        amounts: invoiceAmounts(fee.feeCzk),
        customer: toInvoiceCustomer(event.organizationDetails),
      }
      if (!(await this.repository.markBilled(tx, eventId, update))) {
        throw new AppException(HttpStatus.CONFLICT, "BILLING_STATUS_INVALID")
      }
      return toBillingSummary(
        { ...update, status: "BILLED", paidAt: null },
        event.organizationDetails,
      )
    })
  }

  async markPaid(eventId: string, now: Date = new Date()): Promise<BillingSummary> {
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const event = await this.load(tx, eventId)
      const error = payError(event.billing.status)
      if (error) throw new AppException(HttpStatus.CONFLICT, error)
      if (!(await this.repository.markPaid(tx, eventId, now))) {
        throw new AppException(HttpStatus.CONFLICT, "BILLING_STATUS_INVALID")
      }
      return toBillingSummary(
        { ...event.billing, status: "PAID", paidAt: now },
        event.organizationDetails,
      )
    })
  }

  /**
   * The fee of an event with its settlement. Once billed, the stored amounts replace the live ones
   * and stay when participants change afterwards (D-368).
   */
  async withBilling(eventId: string, live: EventFee): Promise<OrganizerFee> {
    const event = await this.repository.findStateOf(eventId)
    if (!event) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    const { billing } = event
    const summary = toBillingSummary(billing, event.organizationDetails)
    const fee =
      billing.amounts && billing.participants !== null && billing.pricePerParticipantCzk !== null
        ? {
            ...live,
            participants: billing.participants,
            pricePerParticipantCzk: billing.pricePerParticipantCzk,
            feeCzk: billing.amounts.baseCzk,
          }
        : live
    const spayd =
      billing.status === "BILLED" && billing.amounts && billing.invoiceNumber
        ? paymentSpayd({
            bankAccount: this.config.togenaBankAccount,
            amountCzk: billing.amounts.totalCzk,
            variableSymbol: billing.invoiceNumber,
            message: event.name,
          })
        : null
    return {
      fee,
      billing: { ...summary, bankAccount: this.config.togenaBankAccount, paymentSpayd: spayd },
    }
  }

  private async load(
    tx: Parameters<EventBillingRepository["findState"]>[0],
    eventId: string,
  ): Promise<BillingEventState> {
    const event = await this.repository.findState(tx, eventId)
    if (!event) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return event
  }
}
