import { ApplicationTermStatus } from "./evaluation"
import {
  allocatePayment,
  computeAmountPaid,
  computeSummaryPayableAmount,
  computeTermDue,
  computeTermOwed,
  computeTermPaid,
} from "./pricing"

type PreviewTerm = {
  applicationTermId: string
  termId: string
  termNumber: number
  startsOn: Date
  status: ApplicationTermStatus
  priceCzk: number
  payments: { amountCzk: number }[]
}

export type PaymentPreview = {
  /** Paid after the receipt: on the chosen term, without one on the whole application. */
  paidCzk: number
  debtCzk: number
  /** For one term its whole overpayment, for a summary payment only what the receipt adds. */
  overpaymentCzk: number
  isOverpaymentIncrease: boolean
}

/** What saving a payment would do; a summary payment is split by the same rule as the write. */
export function computePaymentPreview(
  terms: PreviewTerm[],
  amountCzk: number,
  termId?: string,
): PaymentPreview | "PAYMENT_TERM_NOT_IN_APPLICATION" | "VALIDATION_FAILED" {
  if (termId !== undefined) {
    const term = terms.find((candidate) => candidate.termId === termId)
    if (!term) return "PAYMENT_TERM_NOT_IN_APPLICATION"
    const paidCzk = computeTermPaid(term.payments) + amountCzk
    const owedCzk = computeTermDue(term) - paidCzk
    return {
      paidCzk,
      debtCzk: Math.max(0, owedCzk),
      overpaymentCzk: Math.max(0, -owedCzk),
      isOverpaymentIncrease: false,
    }
  }
  const owed = terms.map((term) => ({ ...term, owedCzk: computeTermOwed(term, term.payments) }))
  const rows = allocatePayment(amountCzk, owed)
  if (rows.length === 0) return "VALIDATION_FAILED"
  let overpaymentCzk = 0
  const after = owed.map((term) => {
    const allocated =
      rows.find((row) => row.applicationTermId === term.applicationTermId)?.amountCzk ?? 0
    // The surplus may land on a term that already holds an overpayment; only the increase counts.
    overpaymentCzk += Math.max(0, allocated - Math.max(0, term.owedCzk))
    return { status: term.status, owedCzk: term.owedCzk - allocated }
  })
  return {
    paidCzk: computeAmountPaid(terms.flatMap((term) => term.payments)) + amountCzk,
    debtCzk: computeSummaryPayableAmount(after),
    overpaymentCzk,
    isOverpaymentIncrease: overpaymentCzk > 0,
  }
}
