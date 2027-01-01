import type { PaymentTerm } from "@/features/event-overview/api/payments"

/** Needs attention first, then the paid terms, then the waitlisted ones. */
const cardRank = (term: PaymentTerm): number =>
  term.status === "WAITLISTED" ? 2 : term.paymentStatus === "PAID" ? 1 : 0

/** Confirmed and waitlisted terms, and any other term that holds money (so it is never hidden). */
const isShown = (term: PaymentTerm): boolean =>
  term.status === "CONFIRMED" || term.status === "WAITLISTED" || term.paidCzk !== 0

/** The terms the payments show a card for, in the order the organizer works with them. */
export const shownPaymentTerms = (terms: PaymentTerm[]): PaymentTerm[] =>
  terms.filter(isShown).sort((a, b) => cardRank(a) - cardRank(b))
