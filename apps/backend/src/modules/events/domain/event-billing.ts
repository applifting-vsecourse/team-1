import { ErrorCode } from "@/shared/errors/error-code"

export type EventBillingStatus = "UNBILLED" | "BILLED" | "PAID"

export const VAT_RATE_PERCENT = 21
export const INVOICE_DUE_DAYS = 30

/** The state one step on; the status never goes back or skips a step (D-374). */
export function nextBillingStatus(status: EventBillingStatus): EventBillingStatus | null {
  if (status === "UNBILLED") return "BILLED"
  if (status === "BILLED") return "PAID"
  return null
}

/** An event has ended once its last term's last day is behind us (Europe/Prague day, `today`). */
export function hasEventEnded(lastTermEndsOn: Date | null, today: Date): boolean {
  return lastTermEndsOn !== null && lastTermEndsOn.getTime() < today.getTime()
}

/** Why the event cannot be marked as billed now; `null` when it can. */
export function billError(input: {
  status: EventBillingStatus
  isFree: boolean
  lastTermEndsOn: Date | null
  today: Date
}): ErrorCode | null {
  if (input.isFree) return "FREE_EVENT_NOT_BILLABLE"
  if (nextBillingStatus(input.status) !== "BILLED") return "BILLING_STATUS_INVALID"
  if (!hasEventEnded(input.lastTermEndsOn, input.today)) return "EVENT_NOT_ENDED"
  return null
}

/** Whether „Označit jako vyúčtované“ is offered: the same conditions `billError` checks. */
export function canBill(input: {
  status: EventBillingStatus
  isFree: boolean
  lastTermEndsOn: Date | null
  today: Date
}): boolean {
  return billError(input) === null
}

/** Why the event cannot be marked as paid now; `null` when it can. */
export function payError(status: EventBillingStatus): ErrorCode | null {
  return nextBillingStatus(status) === "PAID" ? null : "BILLING_STATUS_INVALID"
}

export type InvoiceAmounts = { baseCzk: number; vatCzk: number; totalCzk: number }

/** 21 % VAT of the whole fee, rounded half up to whole CZK (the QR payment takes whole CZK). */
export function invoiceAmounts(baseCzk: number): InvoiceAmounts {
  const vatCzk = Math.floor((baseCzk * VAT_RATE_PERCENT + 50) / 100)
  return { baseCzk, vatCzk, totalCzk: baseCzk + vatCzk }
}

/** Year and a six-digit sequence, e.g. 2026000001; also the variable symbol. */
export function invoiceNumber(year: number, sequence: number): string {
  return `${year}${String(sequence).padStart(6, "0")}`
}

/** The due day: `INVOICE_DUE_DAYS` after the billing day (a UTC midnight date). */
export function invoiceDueOn(billedOn: Date): Date {
  return new Date(billedOn.getTime() + INVOICE_DUE_DAYS * 86_400_000)
}

export type BillingTerm = { endsOn: Date; cancelledAt: Date | null }

/** Cancelled terms only determine the end when the event has no offered terms left. */
export function lastTermEnd(terms: BillingTerm[]): Date | null {
  const offered = terms.filter((term) => term.cancelledAt === null)
  const pool = offered.length > 0 ? offered : terms
  return pool.reduce<Date | null>(
    (latest, term) => (latest === null || term.endsOn > latest ? term.endsOn : latest),
    null,
  )
}
