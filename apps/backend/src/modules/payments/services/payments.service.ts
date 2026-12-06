import { randomUUID } from "node:crypto"
import {
  computePaymentCorrectionPreview,
  PaymentCorrectionPreview,
} from "@/modules/applications/domain/payment-correction-preview"
import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import { paymentSummary, PaymentSummary } from "@/modules/payments/domain/payment"
import { PaymentsRepository } from "@/modules/payments/repositories/payments.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { Config } from "@/shared/config/config.service"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class PaymentsService {
  constructor(
    private readonly repository: PaymentsRepository,
    private readonly access: OrganizationAccessService,
    private readonly emailQueue: QueuedEmailDispatcher,
    private readonly config: Config,
  ) {}

  async get(user: Identity, applicationId: string): Promise<PaymentSummary> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const application = await this.repository.find(applicationId, organizationId)
    if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return paymentSummary(application)
  }

  async previewCorrection(
    user: Identity,
    applicationId: string,
    receiptId: string,
    amountCzk: number,
    termId?: string,
  ): Promise<PaymentCorrectionPreview> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const application = await this.repository.find(applicationId, organizationId)
    const original =
      application &&
      paymentSummary(application).receipts.find((receipt) => receipt.id === receiptId)
    if (!application || !original) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    if (original.cancelledAt !== null)
      throw new AppException(HttpStatus.CONFLICT, "PAYMENT_RECEIPT_ALREADY_CANCELLED")
    const result = computePaymentCorrectionPreview({
      terms: application.terms.map((term) => ({
        ...term,
        payments: term.payments.filter((row) => row.cancelledAt === null),
      })),
      receiptId,
      amountCzk,
      termId,
      isRefund: original.amountCzk < 0,
    })
    if (!result.ok)
      throw new AppException(
        result.errorCode === "REFUND_EXCEEDS_OVERPAYMENT"
          ? HttpStatus.CONFLICT
          : HttpStatus.BAD_REQUEST,
        result.errorCode,
        undefined,
        result.maximum === undefined
          ? undefined
          : { maximum: String(result.maximum), context: "limit" },
      )
    return result.preview
  }

  /** Without `termId` a summary payment (split over the terms), with it a payment of one term. */
  async record(
    user: Identity,
    applicationId: string,
    requestId: string,
    amountCzk?: number,
    termId?: string,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    await this.repository.record({
      applicationId,
      organizationId,
      recordedById: user.id,
      requestId,
      amountCzk,
      termId,
    })
    this.emailQueue.kick()
  }

  /**
   * US-115, staging and demo only: the signed-in participant settles the remaining debt of one
   * term with a payment of source SIMULATION. Production (flag off) has no such endpoint.
   */
  async simulate(user: Identity, applicationId: string, termId: string): Promise<void> {
    if (!this.config.paymentSimulationEnabled)
      throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    const organizationId = await this.repository.findOrganizationOfUser(user.id, applicationId)
    if (!organizationId) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    await this.repository.record({
      applicationId,
      organizationId,
      recordedById: user.id,
      requestId: randomUUID(),
      termId,
      source: "SIMULATION",
    })
    this.emailQueue.kick()
  }

  /** A refund is always one negative row of one term, so `termId` is required. */
  async refund(
    user: Identity,
    applicationId: string,
    requestId: string,
    amountCzk: number,
    termId?: string,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    await this.repository.record({
      applicationId,
      organizationId,
      recordedById: user.id,
      requestId,
      amountCzk,
      termId,
      isRefund: true,
    })
  }

  async remove(user: Identity, applicationId: string, receiptId: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    await this.repository.remove(applicationId, organizationId, receiptId)
    this.emailQueue.kick()
  }

  async correct(
    user: Identity,
    applicationId: string,
    receiptId: string,
    requestId: string,
    amountCzk: number,
    termId?: string,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const application = await this.repository.find(applicationId, organizationId)
    if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const original = paymentSummary(application).receipts.find(
      (receipt) => receipt.id === receiptId,
    )
    if (!original) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    await this.repository.correct({
      applicationId,
      organizationId,
      recordedById: user.id,
      receiptId,
      requestId,
      amountCzk,
      termId,
      isRefund: original.amountCzk < 0,
    })
    this.emailQueue.kick()
  }
}
