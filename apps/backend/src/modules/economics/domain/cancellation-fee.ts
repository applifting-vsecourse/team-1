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

// Both are compared with the confirmed preview: the sum can stay while the part a refund takes
// from the kept amount changes.
export type RefundSource = { overpaymentCzk: number; retainedCzk: number }

export type FeeCheck =
  | { ok: true }
  | {
      ok: false
      error: ErrorCode
      maximum?: number
      /** What the maximum of a refund adds up from: the same sum can be split anew meanwhile. */
      source?: RefundSource
    }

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

export type RefundSplit = RefundSource & {
  fromRetainedCzk: number
  overpaymentAfterCzk: number
  retainedAfterCzk: number
}

export function checkRefundSource(current: RefundSource, confirmed: RefundSource): FeeCheck {
  if (
    current.overpaymentCzk !== confirmed.overpaymentCzk ||
    current.retainedCzk !== confirmed.retainedCzk
  )
    return { ok: false, error: "REFUND_SPLIT_CHANGED" }
  return { ok: true }
}

/** One refund of a term with a kept amount: the overpayment goes first, then the kept amount (D-392). */
export function splitRefund(
  overpaymentCzk: number,
  retainedCzk: number,
  amountCzk: number,
): ({ ok: true } & RefundSplit) | Extract<FeeCheck, { ok: false }> {
  if (retainedCzk === 0) return { ok: false, error: "CANCELLATION_FEE_NOT_FOUND" }
  if (!Number.isInteger(amountCzk) || amountCzk <= 0)
    return { ok: false, error: "VALIDATION_FAILED" }
  const maximum = overpaymentCzk + retainedCzk
  if (amountCzk > maximum)
    return {
      ok: false,
      error: "CANCELLATION_FEE_REFUND_EXCEEDS_AVAILABLE",
      maximum,
      source: { overpaymentCzk, retainedCzk },
    }
  const fromOverpaymentCzk = Math.min(amountCzk, overpaymentCzk)
  const fromRetainedCzk = amountCzk - fromOverpaymentCzk
  return {
    ok: true,
    overpaymentCzk,
    retainedCzk,
    fromRetainedCzk,
    overpaymentAfterCzk: overpaymentCzk - fromOverpaymentCzk,
    retainedAfterCzk: retainedCzk - fromRetainedCzk,
  }
}

export type FeeEntryKind = "WRITTEN" | "EDITED" | "DELETED" | "REFUNDED"

/** What to store after a change of the kept amount: the income row and the history entry. */
export type FeeChange = {
  income: "create" | "update" | "delete"
  kind: FeeEntryKind
  amountCzk: number
  /** The kept amount after the change; the history shows it. */
  balanceCzk: number
}

export const planFeeWrite = (term: CancellationFeeTerm, amountCzk: number): FeeChange =>
  term.retainedCzk > 0
    ? { income: "update", kind: "EDITED", amountCzk, balanceCzk: amountCzk }
    : { income: "create", kind: "WRITTEN", amountCzk, balanceCzk: amountCzk }

export const planFeeDelete = (term: CancellationFeeTerm): FeeChange => ({
  income: "delete",
  kind: "DELETED",
  amountCzk: term.retainedCzk,
  balanceCzk: 0,
})

/** The income disappears when the refund takes the whole kept amount; the history entry stays. */
export function planRetainedRefund(term: CancellationFeeTerm, amountCzk: number): FeeChange {
  const balanceCzk = Math.max(0, term.retainedCzk - amountCzk)
  return { income: balanceCzk > 0 ? "update" : "delete", kind: "REFUNDED", amountCzk, balanceCzk }
}

/**
 * The kept amount is taken from money paid for the term, so cancelling or lowering a payment must
 * leave the paid amount at least as high as the amount kept.
 */
export function checkRetainedCovered(terms: CancellationFeeTerm[]): FeeCheck {
  const short = terms.find((term) => term.retainedCzk > term.paidCzk)
  return short ? { ok: false, error: "CANCELLATION_FEE_PAYMENT_UNCOVERED" } : { ok: true }
}
