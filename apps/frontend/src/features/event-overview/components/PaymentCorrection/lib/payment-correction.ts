import type {
  Payment,
  PaymentApplication,
  PaymentTerm,
} from "@/features/event-overview/api/payments"

/** The choice of the whole application instead of one term. */
export const WHOLE_APPLICATION = "all"

/** The largest amount the API takes (a 32-bit integer). */
const MAX_AMOUNT = 2147483647

/** The typed amount in whole crowns ("1 500", "1500,00"); NaN when it is not a number. */
export function parseCorrectionAmount(text: string): number {
  const normalized = text.replace(/\s/g, "")
  return /^\d+(?:,00)?$/.test(normalized) ? Number(normalized.replace(/,00$/, "")) : NaN
}

export const isCorrectionAmount = (amount: number) =>
  Number.isInteger(amount) && amount > 0 && amount <= MAX_AMOUNT

/** The term the payment was recorded for; null when it was for the whole application. */
export function recordedTermId(payment: Pick<Payment, "isSummary" | "rows">): string | null {
  return payment.isSummary === true || payment.rows.length !== 1
    ? null
    : (payment.rows[0]?.termId ?? null)
}

/** The terms a correction can go to: a refund only to its own term or one with an overpayment. */
export const correctionTerms = (application: PaymentApplication, payment: Payment): PaymentTerm[] =>
  application.terms.filter(
    (term) =>
      payment.amountCzk >= 0 || term.termId === payment.rows[0]?.termId || term.refundableCzk > 0,
  )
