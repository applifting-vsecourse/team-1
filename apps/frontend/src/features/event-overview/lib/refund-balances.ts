import { apiErrorParams } from "@/lib/api-client"

/** The two balances of a cancelled term that a refund is taken from. */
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
  /** The preview or the write failed, so nothing on screen is verified. */
  hasProblem: boolean
}): RefundSource | null {
  if (hasProblem) return null
  // The line with the split repeats both balances.
  if (split) return split.overpaymentCzk > 0 ? null : split
  return limit ?? (isOutdated ? null : opened)
}
