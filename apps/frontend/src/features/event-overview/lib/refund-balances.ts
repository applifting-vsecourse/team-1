import { apiErrorParams } from "@/lib/api-client"

// Both are compared with the confirmed preview: the sum can stay while the part a refund takes
// from the kept amount changes.
export type RefundSource = { overpaymentCzk: number; retainedCzk: number }

/** The balances behind a refusal of an amount above both of them together; null for another error. */
export function refundLimit(error: unknown): RefundSource | null {
  const params = apiErrorParams(error)
  const overpaymentCzk = Number(params?.overpaymentCzk)
  const retainedCzk = Number(params?.retainedCzk)
  return Number.isFinite(overpaymentCzk) && Number.isFinite(retainedCzk)
    ? { overpaymentCzk, retainedCzk }
    : null
}

export const isSameSource = (a: RefundSource, b: RefundSource) =>
  a.overpaymentCzk === b.overpaymentCzk && a.retainedCzk === b.retainedCzk

/** The balances shown next to the term, or null when none can be trusted or they show elsewhere. */
export function contextBalances({
  opened,
  split,
  limit,
  isOutdated,
  hasProblem,
}: {
  /** As read when the dialog was opened. */
  opened: RefundSource
  split: RefundSource | null
  limit: RefundSource | null
  /** Something contradicted the balances read on opening; they never come back. */
  isOutdated: boolean
  /** The preview or the write failed; only a split read since then is still verified. */
  hasProblem: boolean
}): RefundSource | null {
  // Ahead of a refused write: this one was read after it. The line with the split repeats both
  // balances, except without an overpayment.
  if (split) return split.overpaymentCzk > 0 ? null : split
  if (hasProblem) return null
  // Without an overpayment the limit under the field is the kept amount: said once.
  if (limit) return limit.overpaymentCzk > 0 ? limit : null
  return isOutdated ? null : opened
}
