import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { computeRefundableAmount, computeTermDue } from "@/modules/applications/domain/pricing"
import { ErrorCode } from "@/shared/errors/error-code"

/** The kept amount of one cancelled term and the money around it (D-266). */
export type CancellationFeeTerm = {
  status: ApplicationTermStatus
  priceCzk: number
  /** Paid minus refunds, as the term's payment rows add up. */
  paidCzk: number
  /** The amount kept now; 0 without one. */
  retainedCzk: number
}

/** Overpayment of the term after the kept amount: the one definition is `computeRefundableAmount`. */
export const termOverpayment = (term: CancellationFeeTerm): number =>
  computeRefundableAmount(computeTermDue(term), term.paidCzk, term.retainedCzk)

export type FeeCheck = { ok: true } | { ok: false; error: ErrorCode; maximum?: number }

/**
 * A kept amount is written for a cancelled term and at most up to its overpayment, counting the
 * amount already kept when it is changed.
 */
export function checkCancellationFee(term: CancellationFeeTerm, amountCzk: number): FeeCheck {
  if (term.status !== "CANCELLED")
    return { ok: false, error: "CANCELLATION_FEE_TERM_NOT_CANCELLED" }
  if (!Number.isInteger(amountCzk) || amountCzk <= 0)
    return { ok: false, error: "INCOME_ITEM_AMOUNT_INVALID" }
  const maximum = termOverpayment(term) + term.retainedCzk
  if (amountCzk > maximum)
    return { ok: false, error: "CANCELLATION_FEE_EXCEEDS_OVERPAYMENT", maximum }
  return { ok: true }
}

/**
 * A refund of the kept amount. While the term still has an overpayment, a refund goes there first
 * (the design proposal, not yet confirmed by the PM), so the kept amount is returned only after.
 */
export function checkRetainedRefund(term: CancellationFeeTerm, amountCzk: number): FeeCheck {
  if (term.retainedCzk === 0) return { ok: false, error: "CANCELLATION_FEE_NOT_FOUND" }
  if (termOverpayment(term) > 0) return { ok: false, error: "CANCELLATION_FEE_OVERPAYMENT_FIRST" }
  if (!Number.isInteger(amountCzk) || amountCzk <= 0)
    return { ok: false, error: "VALIDATION_FAILED" }
  if (amountCzk > term.retainedCzk)
    return {
      ok: false,
      error: "CANCELLATION_FEE_REFUND_EXCEEDS_RETAINED",
      maximum: term.retainedCzk,
    }
  return { ok: true }
}
