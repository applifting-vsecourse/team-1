import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  checkCancellationFee,
  checkRetainedCovered,
  FeeCheck,
  planFeeDelete,
  planFeeWrite,
  planRetainedRefund,
  RefundSource,
  RefundSplit,
  splitRefund,
  termOverpayment,
} from "@/modules/economics/domain/cancellation-fee"
import { parseDay } from "@/modules/economics/domain/expense"
import {
  CancellationFeeContext,
  CancellationFeesRepository,
} from "@/modules/economics/repositories/cancellation-fees.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

// Stored as the income name; the UI shows its own translated label for this kind.
const INCOME_NAME = "Storno poplatky"

@Injectable()
export class CancellationFeeService {
  constructor(
    private readonly fees: CancellationFeesRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** Writes the kept amount of a cancelled term, or changes the one already written. */
  async write(
    user: Identity,
    applicationId: string,
    termId: string,
    amountCzk: number,
    date: string,
  ): Promise<void> {
    const day = parseDay(date)
    if (!day) throw new AppException(HttpStatus.BAD_REQUEST, "INCOME_ITEM_DATE_INVALID")
    await this.changing(user, applicationId, termId, async (tx, term) => {
      this.assertOk(checkCancellationFee(term, amountCzk))
      await this.fees.apply(tx, term, planFeeWrite(term, amountCzk), {
        name: INCOME_NAME,
        date: day,
        userId: user.id,
      })
    })
  }

  async delete(user: Identity, applicationId: string, termId: string): Promise<void> {
    await this.changing(user, applicationId, termId, async (tx, term) => {
      if (!term.incomeId) throw new AppException(HttpStatus.NOT_FOUND, "CANCELLATION_FEE_NOT_FOUND")
      await this.fees.apply(tx, term, planFeeDelete(term), {
        name: INCOME_NAME,
        date: null,
        userId: user.id,
      })
    })
  }

  /** Cancelling or lowering a payment must leave every kept amount covered by what is paid. */
  async assertPaymentsCoverFees(tx: Transaction, applicationId: string): Promise<void> {
    this.assertOk(checkRetainedCovered(await this.fees.findKept(tx, applicationId)))
  }

  /** A refund of the kept amount, in the transaction of the refund payment itself. */
  async lockTerm(
    tx: Transaction,
    applicationId: string,
    termId: string,
    organizationId: string,
  ): Promise<CancellationFeeContext> {
    const term = await this.fees.lockAndFind(tx, applicationId, termId, organizationId)
    if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
    return term
  }

  /**
   * A restored term is owed again, so its kept amount stops being an income and counts as a
   * payment of the term (D-392). Runs in the transaction of the restore.
   */
  async releaseForRestoredTerm(
    tx: Transaction,
    applicationId: string,
    termId: string,
    organizationId: string,
    userId: string,
  ): Promise<void> {
    const term = await this.lockTerm(tx, applicationId, termId, organizationId)
    if (term.retainedCzk === 0) return
    await this.fees.apply(tx, term, planFeeDelete(term), {
      name: INCOME_NAME,
      date: null,
      userId,
    })
  }

  // Shared by the preview and the write, so what was confirmed is what gets stored.
  previewRefund(overpaymentCzk: number, retainedCzk: number, amountCzk: number): RefundSplit {
    const split = splitRefund(overpaymentCzk, retainedCzk, amountCzk)
    this.assertOk(split)
    const { overpaymentAfterCzk, retainedAfterCzk, fromRetainedCzk } = split as RefundSplit
    return {
      overpaymentCzk,
      retainedCzk,
      fromRetainedCzk,
      overpaymentAfterCzk,
      retainedAfterCzk,
    }
  }

  /** `term` is as read under the lock, before the refund row of `amountCzk` was inserted. */
  async refundRetained(
    tx: Transaction,
    term: CancellationFeeContext,
    amountCzk: number,
    /** The balances of the preview the organizer confirmed. */
    confirmed: RefundSource,
    userId: string,
  ): Promise<void> {
    if (
      termOverpayment(term) !== confirmed.overpaymentCzk ||
      term.retainedCzk !== confirmed.retainedCzk
    )
      throw new AppException(HttpStatus.CONFLICT, "REFUND_SPLIT_CHANGED")
    const { fromRetainedCzk } = this.previewRefund(
      termOverpayment(term),
      term.retainedCzk,
      amountCzk,
    )
    if (fromRetainedCzk === 0) return
    await this.fees.apply(tx, term, planRetainedRefund(term, fromRetainedCzk), {
      name: INCOME_NAME,
      date: null,
      userId,
    })
  }

  private async changing(
    user: Identity,
    applicationId: string,
    termId: string,
    work: (
      tx: Transaction,
      term: NonNullable<Awaited<ReturnType<CancellationFeesRepository["lockAndFind"]>>>,
    ) => Promise<void>,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const eventId = await this.fees.findEventId(applicationId, termId, organizationId)
    if (!eventId) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const term = await this.fees.lockAndFind(tx, applicationId, termId, organizationId)
      if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
      await work(tx, term)
    })
  }

  private assertOk(check: FeeCheck): void {
    if (check.ok) return
    throw new AppException(
      check.error === "CANCELLATION_FEE_EXCEEDS_OVERPAYMENT" ||
        check.error === "CANCELLATION_FEE_PAYMENT_UNCOVERED" ||
        check.error === "CANCELLATION_FEE_REFUND_EXCEEDS_AVAILABLE" ||
        check.error === "CANCELLATION_FEE_NOT_FOUND"
        ? HttpStatus.CONFLICT
        : HttpStatus.BAD_REQUEST,
      check.error,
      undefined,
      check.maximum === undefined
        ? undefined
        : {
            maximum: String(check.maximum),
            context: "limit",
            ...(check.source && {
              overpaymentCzk: String(check.source.overpaymentCzk),
              retainedCzk: String(check.source.retainedCzk),
            }),
          },
    )
  }
}
