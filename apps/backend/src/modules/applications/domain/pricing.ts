import { ApplicationTermStatus } from "./evaluation"

/** Live total of the terms ticked in the form, before evaluation (US-40). */
export function computeSelectionPrice(termPricesCzk: number[]): number {
  return termPricesCzk.reduce((sum, price) => sum + price, 0)
}

/** Amount due = sum of frozen prices of confirmed and archived terms (US-40). */
export function computeAmountDue(
  terms: { status: ApplicationTermStatus; priceCzk: number }[],
): number {
  return terms
    .filter((term) => term.status === "CONFIRMED" || term.status === "ARCHIVED")
    .reduce((sum, term) => sum + term.priceCzk, 0)
}

export type AveragePrice = {
  /** Whole CZK; null when there is neither a participation nor a term to take a price from. */
  averagePrice: number | null
  priceSource: "PARTICIPATIONS" | "TERMS"
}

/**
 * The price the break-even point and the scenarios count with (D-216): the average amount due of
 * the confirmed and archived applications in terms, without them the average price of the terms.
 *
 * @param termPricesCzk prices of the terms of the event that are not cancelled
 */
export function computeAveragePrice(
  applicationTerms: { status: ApplicationTermStatus; priceCzk: number }[],
  termPricesCzk: number[],
): AveragePrice {
  const due = applicationTerms
    .filter((term) => term.status === "CONFIRMED" || term.status === "ARCHIVED")
    .map(computeTermDue)
  const prices = due.length ? due : termPricesCzk
  return {
    averagePrice: prices.length
      ? Math.round(prices.reduce((sum, price) => sum + price, 0) / prices.length)
      : null,
    priceSource: due.length ? "PARTICIPATIONS" : "TERMS",
  }
}

export function computeAmountPaid(payments: { amountCzk: number }[]): number {
  return payments.reduce((sum, payment) => sum + payment.amountCzk, 0)
}

/**
 * The overpayment of a term: paid (refunds already taken off) − due − the amount the organizer
 * kept of a cancelled term (D-266). The one place this is defined; the maximum money that can be
 * returned without creating a new debt.
 */
export function computeRefundableAmount(
  amountDue: number,
  amountPaid: number,
  retainedCzk = 0,
): number {
  return Math.max(0, -computeAmountOwed(amountDue, amountPaid) - retainedCzk)
}

/**
 * Owed = due − paid (US-44). Negative means an overpayment and is shown as
 * such rather than hidden.
 */
export function computeAmountOwed(amountDue: number, amountPaid: number): number {
  return amountDue - amountPaid
}

/** How the payment of an application stands, as the participant sees it (US-54). */
export type PaymentStatus = "NOTHING_DUE" | "UNPAID" | "PARTIALLY_PAID" | "PAID" | "OVERPAID"

/** Nothing due (no confirmed term) wins over unpaid; any overpayment shows as one. */
export function computePaymentStatus(amountDue: number, amountPaid: number): PaymentStatus {
  const owed = computeAmountOwed(amountDue, amountPaid)
  if (owed < 0) return "OVERPAID"
  if (amountDue === 0) return "NOTHING_DUE"
  if (owed === 0) return "PAID"
  return amountPaid === 0 ? "UNPAID" : "PARTIALLY_PAID"
}

/** An omitted receipt amount settles the remaining debt, accounting for earlier receipts. */
export function resolvePaymentAmount(
  amountCzk: number | undefined,
  amountDue: number,
  amountPaid = 0,
): number {
  return amountCzk ?? Math.max(0, computeAmountOwed(amountDue, amountPaid))
}

// ---------------------------------------------------------------------------
// Per application in a term (PVT, `ApplicationTerm`) — US-137, D-051.
// The summary of an application is the sum over its terms; the functions above
// stay as thin wrappers with unchanged values.
// ---------------------------------------------------------------------------

/** Due of one term: confirmed and archived terms retain their frozen price. */
export function computeTermDue(term: { status: ApplicationTermStatus; priceCzk: number }): number {
  return term.status === "CONFIRMED" || term.status === "ARCHIVED" ? term.priceCzk : 0
}

/** Paid of one term = sum of its non-cancelled rows (refunds are negative rows). */
export function computeTermPaid(payments: { amountCzk: number }[]): number {
  return computeAmountPaid(payments)
}

/** `retainedCzk`: the amount kept of a cancelled term is not money the participant is owed back. */
export function computeTermOwed(
  term: { status: ApplicationTermStatus; priceCzk: number },
  payments: { amountCzk: number }[],
  retainedCzk = 0,
): number {
  return computeAmountOwed(computeTermDue(term), computeTermPaid(payments) - retainedCzk)
}

/** What one more payment does to a term: paid before → after, and what is then left or over. */
export type TermAfterPayment = {
  fromCzk: number
  toCzk: number
  restCzk: number
  overCzk: number
}

/** `owedCzk` is the debt of the term now (negative = already overpaid), `paidCzk` what was paid. */
export function computeTermAfterPayment(
  paidCzk: number,
  owedCzk: number,
  paymentCzk: number,
): TermAfterPayment {
  const rest = owedCzk - paymentCzk
  return {
    fromCzk: paidCzk,
    toCzk: paidCzk + paymentCzk,
    restCzk: Math.max(0, rest),
    overCzk: Math.max(0, -rest),
  }
}

export function computeTermPaymentStatus(
  term: { status: ApplicationTermStatus; priceCzk: number },
  payments: { amountCzk: number }[],
  retainedCzk = 0,
): PaymentStatus {
  return computePaymentStatus(computeTermDue(term), computeTermPaid(payments) - retainedCzk)
}

/** A term is in debt when it is confirmed and its payments do not cover its price (US-51, US-45). */
export function termHasDebt(
  term: { status: ApplicationTermStatus; priceCzk: number },
  payments: { amountCzk: number }[],
): boolean {
  return computeTermOwed(term, payments) > 0
}

/** Sum of positive term balances without offsetting each term's overpayments (D-088). */
export function computePayableAmount(termsOwedCzk: number[]): number {
  return termsOwedCzk.reduce((sum, owed) => sum + Math.max(0, owed), 0)
}

/** A summary payment settles confirmed debt (D-087), independently of historical balances. */
export function computeSummaryPayableAmount(
  terms: { status: ApplicationTermStatus; owedCzk: number }[],
): number {
  return computePayableAmount(
    terms.filter((term) => term.status === "CONFIRMED").map((term) => term.owedCzk),
  )
}

type PricedTerm = {
  status: ApplicationTermStatus
  priceCzk: number
  payments: { amountCzk: number }[]
  /** The amount kept of a cancelled term (D-266); absent where it is not known or not shown. */
  retainedCzk?: number
}

/** Debt of an application: the positive debts of its confirmed terms, never offset by an overpayment elsewhere (D-088). */
export function computeApplicationPayable(terms: PricedTerm[]): number {
  return computeSummaryPayableAmount(
    terms.map((term) => ({
      status: term.status,
      owedCzk: computeTermOwed(term, term.payments, term.retainedCzk),
    })),
  )
}

/** Debt in the application list is never negative; overpayments have their own payment status. */
export function computeApplicationOwed(terms: PricedTerm[]): number {
  return computeApplicationPayable(terms)
}

/** Overpayments of the terms added up; a debt of another term does not lower them (D-088). */
export function computeApplicationOverpaid(terms: PricedTerm[]): number {
  return terms.reduce(
    (sum, term) => sum + Math.max(0, -computeTermOwed(term, term.payments, term.retainedCzk)),
    0,
  )
}

/** A confirmed term in debt makes the application unpaid whatever another term was overpaid (D-088). */
export function computeApplicationPaymentStatus(terms: PricedTerm[]): PaymentStatus {
  const owed = computeApplicationOwed(terms)
  if (owed > 0) {
    const paid = computeAmountPaid(terms.flatMap((term) => term.payments))
    return paid === 0 ? "UNPAID" : "PARTIALLY_PAID"
  }
  if (computeApplicationOverpaid(terms) > 0) return "OVERPAID"
  return computeAmountDue(terms) === 0 ? "NOTHING_DUE" : "PAID"
}

export type AllocationTerm = {
  applicationTermId: string
  status: ApplicationTermStatus
  startsOn: Date
  termNumber: number
  /** Current debt of the term (negative = overpaid). */
  owedCzk: number
}

export type AllocatedPayment = { applicationTermId: string; amountCzk: number }

/**
 * Splits a summary payment into rows per term. Order: earliest term first (by
 * start date, tie → term number), only CONFIRMED terms with a debt, each up to
 * its debt. What is left is an overpayment on the last CONFIRMED term in that
 * order — or, with no confirmed term, on the last nonarchived term. Shortfall
 * therefore stays on the latest terms. Knows nothing about application borders,
 * so it can later run over the terms of a whole submission.
 */
export function allocatePayment(amountCzk: number, terms: AllocationTerm[]): AllocatedPayment[] {
  if (amountCzk <= 0) return []
  const ordered = terms
    .filter((term) => term.status !== "ARCHIVED")
    .sort((a, b) => a.startsOn.getTime() - b.startsOn.getTime() || a.termNumber - b.termNumber)
  if (ordered.length === 0) return []
  const confirmed = ordered.filter((term) => term.status === "CONFIRMED")
  const rows: AllocatedPayment[] = []
  let left = amountCzk
  for (const term of confirmed) {
    if (left === 0) break
    if (term.owedCzk <= 0) continue
    const part = Math.min(left, term.owedCzk)
    rows.push({ applicationTermId: term.applicationTermId, amountCzk: part })
    left -= part
  }
  if (left > 0) {
    const pool = confirmed.length > 0 ? confirmed : ordered
    const target = pool[pool.length - 1]
    const existing = rows.find((row) => row.applicationTermId === target.applicationTermId)
    if (existing) existing.amountCzk += left
    else rows.push({ applicationTermId: target.applicationTermId, amountCzk: left })
  }
  return rows
}
