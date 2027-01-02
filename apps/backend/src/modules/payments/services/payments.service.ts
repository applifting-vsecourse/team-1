import { randomUUID } from "node:crypto"
import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  computePaymentCorrectionPreview,
  PaymentCorrectionPreview,
} from "@/modules/applications/domain/payment-correction-preview"
import {
  computePaymentPreview,
  PaymentPreview,
} from "@/modules/applications/domain/payment-preview"
import { RefundSource } from "@/modules/economics/domain/cancellation-fee"
import { CancellationFeeService } from "@/modules/economics/services/cancellation-fee.service"
import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import { paymentSummary, PaymentSummary } from "@/modules/payments/domain/payment"
import { matchesPaymentDueDates } from "@/modules/payments/domain/payment-due-dates"
import {
  canReopenReconciliation,
  isManualReceiptId,
  reconciliationCandidate,
  ReconciliationCandidate,
  ReconciliationSymbol,
  reconciliationWindow,
} from "@/modules/payments/domain/payment-reconciliation"
import { BankTransactionsRepository } from "@/modules/payments/repositories/bank-transactions.repository"
import {
  PaymentsRepository,
  RecordPaymentInput,
} from "@/modules/payments/repositories/payments.repository"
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
    private readonly bankTransactions: BankTransactionsRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly cancellationFees: CancellationFeeService,
  ) {}

  async get(user: Identity, applicationId: string): Promise<PaymentSummary> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const application = await this.repository.find(applicationId, organizationId)
    if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return paymentSummary(application)
  }

  async previewPayment(
    user: Identity,
    applicationId: string,
    amountCzk: number,
    termId?: string,
  ): Promise<PaymentPreview> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const application = await this.repository.find(applicationId, organizationId)
    if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const result = computePaymentPreview(
      application.terms.map((term) => ({
        ...term,
        payments: term.payments.filter((row) => row.cancelledAt === null),
      })),
      amountCzk,
      termId,
    )
    if (typeof result === "string") throw new AppException(HttpStatus.BAD_REQUEST, result)
    return result
  }

  async previewRefund(user: Identity, applicationId: string, amountCzk: number, termId?: string) {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const application = await this.repository.find(applicationId, organizationId)
    if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const term = paymentSummary(application).terms.find((row) => row.termId === termId)
    if (!term) {
      // A term of another organization is refused like any foreign record.
      if (termId !== undefined && !(await this.repository.hasTerm(termId, organizationId)))
        throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      throw new AppException(HttpStatus.BAD_REQUEST, "PAYMENT_TERM_NOT_IN_APPLICATION")
    }
    return this.cancellationFees.previewRefund(term.refundableCzk, term.retainedCzk ?? 0, amountCzk)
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
      paymentPeriod: application.paymentPeriod,
      previewedAt: new Date(),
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

  private async reconciliationTarget(
    applicationId: string,
    organizationId: string,
    termId?: string,
  ): Promise<{ scope: { eventId: string; organizationId: string }; symbol: ReconciliationSymbol }> {
    const target = await this.repository.findReconciliationTarget(
      applicationId,
      organizationId,
      termId,
    )
    if (!target) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    if (termId !== undefined && target.termNumbers.length === 0)
      throw new AppException(HttpStatus.BAD_REQUEST, "PAYMENT_TERM_NOT_IN_APPLICATION")
    return {
      scope: { eventId: target.eventId, organizationId },
      symbol: { applicationNumber: target.number, termNumbers: target.termNumbers },
    }
  }

  async bankCandidates(
    user: Identity,
    applicationId: string,
    amountCzk: number,
    termId?: string,
  ): Promise<ReconciliationCandidate[]> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const { symbol, scope } = await this.reconciliationTarget(applicationId, organizationId, termId)
    const window = reconciliationWindow(amountCzk, new Date())
    const rows = await this.bankTransactions.listReconciliationRows(scope, window)
    return rows.flatMap((row) => reconciliationCandidate(row, symbol, window) ?? [])
  }

  private async recordWithReconciliation(
    input: RecordPaymentInput,
    bankTransactionId: string,
  ): Promise<void> {
    const { applicationId, organizationId, requestId, amountCzk, termId } = input
    if (amountCzk === undefined) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    const { symbol, scope } = await this.reconciliationTarget(applicationId, organizationId, termId)

    await this.unitOfWork.run(async (tx) => {
      // Bank assignment, import and cancellation take the bank lock before recording a receipt.
      const row = await this.bankTransactions.lockReconciliationRow(tx, scope, bankTransactionId)
      if (!row) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      const alreadyLinked =
        row.status === "MATCHED" &&
        row.receiptId === requestId &&
        row.applicationId === applicationId
      if (
        !alreadyLinked &&
        (row.status !== "UNMATCHED" ||
          !reconciliationCandidate(row, symbol, reconciliationWindow(amountCzk, new Date())))
      )
        throw new AppException(HttpStatus.CONFLICT, "BANK_TRANSACTION_NOT_MATCHABLE")

      const created = await this.repository.recordInTransaction(tx, input)
      if (alreadyLinked && !created) return
      // An existing receipt cannot acquire a new linkage through a retried submission.
      if (!created || alreadyLinked)
        throw new AppException(HttpStatus.CONFLICT, "BANK_TRANSACTION_NOT_MATCHABLE")
      await this.bankTransactions.saveReconciliation(
        tx,
        bankTransactionId,
        applicationId,
        requestId,
      )
    })
  }

  /** Without `termId` a summary payment (split over the terms), with it a payment of one term. */
  async record(
    user: Identity,
    applicationId: string,
    requestId: string,
    amountCzk?: number,
    termId?: string,
    bankTransactionId?: string,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const input = {
      applicationId,
      organizationId,
      recordedById: user.id,
      requestId,
      amountCzk,
      termId,
    }
    if (bankTransactionId === undefined) await this.repository.record(input)
    else await this.recordWithReconciliation(input, bankTransactionId)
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
    fromRetained = false,
    confirmed?: Partial<RefundSource>,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const input = {
      applicationId,
      organizationId,
      recordedById: user.id,
      requestId,
      amountCzk,
      termId,
      isRefund: true,
      fromRetained,
    }
    if (!fromRetained) {
      await this.repository.record(input)
      return
    }
    if (termId === undefined) throw new AppException(HttpStatus.BAD_REQUEST, "REFUND_TERM_REQUIRED")
    const { overpaymentCzk, retainedCzk } = confirmed ?? {}
    if (overpaymentCzk === undefined || retainedCzk === undefined)
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    await this.unitOfWork.run(async (tx) => {
      // The kept amount is read under the application lock before the refund row lands.
      const term = await this.cancellationFees.lockTerm(tx, applicationId, termId, organizationId)
      const created = await this.repository.recordInTransaction(tx, input)
      // A retry of a recorded refund is not judged again: the balances already moved.
      if (created)
        await this.cancellationFees.refundRetained(
          tx,
          term,
          amountCzk,
          { overpaymentCzk, retainedCzk },
          user.id,
        )
    })
  }

  private async reopenBankReconciliation(
    transaction: Transaction,
    applicationId: string,
    organizationId: string,
    receiptId: string,
  ): Promise<void> {
    // Imported receipts have their own legacy cancellation handling in the payments repository.
    if (!isManualReceiptId(receiptId)) return
    const row = await this.bankTransactions.lockReconciliationByReceipt(
      transaction,
      applicationId,
      organizationId,
      receiptId,
    )
    if (row && canReopenReconciliation(row))
      await this.bankTransactions.reopenReconciliation(transaction, row.id)
  }

  async remove(user: Identity, applicationId: string, receiptId: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    // Resolve only committed receipts before taking any lock, so their bank linkage is visible.
    if (!(await this.repository.hasReceipt(applicationId, organizationId, receiptId)))
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    await this.unitOfWork.run(async (tx) => {
      await this.reopenBankReconciliation(tx, applicationId, organizationId, receiptId)
      await this.repository.remove(tx, applicationId, organizationId, receiptId, user.id)
      await this.cancellationFees.assertPaymentsCoverFees(tx, applicationId)
    })
    this.emailQueue.kick()
  }

  async correct(
    user: Identity,
    applicationId: string,
    receiptId: string,
    requestId: string,
    amountCzk: number,
    termId?: string,
    expectedDueDates?: { termId: string; dueAt: string }[],
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const application = await this.repository.find(applicationId, organizationId)
    if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    // Read the committed original first. The repository must see its bank linkage before locking
    // the application, in the same bank row → application order as the initial write.
    const original = paymentSummary(application).receipts.find(
      (receipt) => receipt.id === receiptId,
    )
    if (!original) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    await this.unitOfWork.run(async (tx) => {
      await this.reopenBankReconciliation(tx, applicationId, organizationId, receiptId)
      const result = await this.repository.correct(tx, {
        applicationId,
        organizationId,
        recordedById: user.id,
        receiptId,
        requestId,
        amountCzk,
        termId,
        isRefund: original.amountCzk < 0,
      })
      if (!result) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (
        expectedDueDates &&
        !result.replayed &&
        !matchesPaymentDueDates(expectedDueDates, result.debt?.terms ?? [])
      )
        throw new AppException(HttpStatus.CONFLICT, "PAYMENT_DUE_DATE_CHANGED")
      await this.cancellationFees.assertPaymentsCoverFees(tx, applicationId)
    })
    this.emailQueue.kick()
  }
}
