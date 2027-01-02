import { isApplicationEditable } from "@/modules/applications/domain/application-editable"
import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import {
  computeOverviewPaymentDeadline,
  type FixedPaymentDate,
  type PaymentPeriod,
} from "@/modules/applications/domain/payment-deadline"
import {
  computeApplicationDue,
  computeApplicationPaid,
} from "@/modules/applications/domain/payment-details"
import {
  computeAmountOwed,
  computeRefundableAmount,
  computeSummaryPayableAmount,
  computeTermDue,
  computeTermOwed,
  computeTermPaid,
  computeTermPaymentStatus,
  PaymentStatus,
} from "@/modules/applications/domain/pricing"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"

/** One stored row: money of one receipt on one application in a term. */
export type PaymentRow = {
  id: string
  receiptId: string
  correctsReceiptId: string | null
  isSummary: boolean | null
  cancelledAt: Date | null
  amountCzk: number
  recordedByName: string
  createdAt: Date
}

export type PaymentTerm = {
  applicationTermId: string
  termId: string
  termNumber: number
  /** Optional name of the term (D-053); null = the term is known by its dates. */
  termName: string | null
  status: ApplicationTermStatus
  priceCzk: number
  /** The amount the organizer kept of this cancelled term (D-266); 0 without one. */
  retainedCzk?: number
  /** The day of that income; null without one. */
  retainedOn?: Date | null
  startsOn: Date
  endsOn: Date
  confirmedAt: Date
  paymentPeriodStartedAt: Date | null
  fixedPaymentDate?: FixedPaymentDate
  paymentReminderSentAt: Date | null
  paymentReminderDeliveredAt: Date | null
  /** Who sent the reminder by hand; null with a sent time means the scheduler did. */
  paymentReminderSentByName: string | null
  /** Stored rows, including cancelled entries for the audit history. */
  payments: PaymentRow[]
}

export type PaymentApplication = {
  id: string
  eventId: string
  eventName: string
  paymentPeriod: PaymentPeriod
  /** Account the organization receives payments to; shown next to each term's variable symbol. */
  bankAccount: string
  number: number
  firstName: string
  lastName: string
  pronouns: string | null
  individualAccommodation: boolean
  accommodationRequest: string | null
  nextReminderAttemptAt: Date | null
  /** The reminder is switched off for the whole application (D-102); null = on. */
  paymentReminderDisabledAt: Date | null
  paymentReminderDisabledByName: string | null
  birthDate: Date
  gender: "FEMALE" | "MALE"
  /** Contact of the applicant who submitted the application. */
  email: string
  /** Phone of the participant (required since D-079); null for an application from before that. */
  phone: string | null
  terms: PaymentTerm[]
}

export function nextReminderAttemptInMs(nextAttemptAt: Date | null, now: number): number | null {
  return nextAttemptAt === null ? null : Math.max(0, nextAttemptAt.getTime() - now)
}

export type PaymentTermSummary = PaymentTerm & {
  variableSymbol: string
  dueCzk: number
  paidCzk: number
  /** Negative is an overpayment of this term. */
  owedCzk: number
  paymentStatus: PaymentStatus
  /** Most that can be returned for this term: its overpayment, 0 without one. */
  refundableCzk: number
  paymentDueAt: Date | null
}

/** One receipt: money that arrived at once, split into rows per term. */
export type Receipt = {
  id: string
  amountCzk: number
  recordedByName: string
  createdAt: Date
  cancelledAt: Date | null
  correctsReceiptId: string | null
  isSummary: boolean | null
  rows: { applicationTermId: string; termId: string; termNumber: number; amountCzk: number }[]
}

export type PaymentSummary = Omit<PaymentApplication, "terms"> & {
  terms: PaymentTermSummary[]
  receipts: Receipt[]
  /** Summary symbol `…000`. */
  variableSymbol: string
  amountDueCzk: number
  amountPaidCzk: number
  amountOwedCzk: number
  /** What a summary payment settles right now: debts less overpayments of the confirmed terms. */
  payableCzk: number
  /** The term a refund is offered for first (the most overpaid one); null without an overpayment. */
  refundableTermId: string | null
  /** The details can still be edited (D-141): a live term that has not ended. */
  isEditable: boolean
}

/** Groups the rows of an application by receipt, in the order the receipts arrived. */
export function groupReceipts(terms: PaymentTerm[]): Receipt[] {
  const receipts = new Map<string, Receipt>()
  const correctedIds = new Set(
    terms
      .flatMap((term) => term.payments.map((payment) => payment.correctsReceiptId))
      .filter((id): id is string => id !== null),
  )
  const rows = terms
    .flatMap((term) =>
      term.payments
        .filter(
          (payment) =>
            payment.cancelledAt === null ||
            payment.correctsReceiptId !== null ||
            correctedIds.has(payment.receiptId),
        )
        .map((payment) => ({ term, payment })),
    )
    .sort(
      (a, b) =>
        a.payment.createdAt.getTime() - b.payment.createdAt.getTime() ||
        a.payment.id.localeCompare(b.payment.id),
    )
  for (const { term, payment } of rows) {
    const receipt = receipts.get(payment.receiptId) ?? {
      id: payment.receiptId,
      amountCzk: 0,
      recordedByName: payment.recordedByName,
      createdAt: payment.createdAt,
      cancelledAt: payment.cancelledAt,
      correctsReceiptId: payment.correctsReceiptId,
      isSummary: payment.isSummary,
      rows: [],
    }
    receipt.amountCzk += payment.amountCzk
    receipt.rows.push({
      applicationTermId: term.applicationTermId,
      termId: term.termId,
      termNumber: term.termNumber,
      amountCzk: payment.amountCzk,
    })
    receipts.set(payment.receiptId, receipt)
  }
  return [...receipts.values()]
}

export function paymentSummary(
  application: PaymentApplication,
  now: Date = new Date(),
): PaymentSummary {
  const terms = [...application.terms]
    .sort((a, b) => a.startsOn.getTime() - b.startsOn.getTime() || a.termNumber - b.termNumber)
    .map((term) => {
      const payments = term.payments.filter((payment) => payment.cancelledAt === null)
      const dueCzk = computeTermDue(term)
      const paidCzk = computeTermPaid(payments)
      const owedCzk = computeTermOwed(term, payments, term.retainedCzk ?? 0)
      return {
        ...term,
        payments,
        variableSymbol: variableSymbol(application.number, term.termNumber),
        dueCzk,
        paidCzk,
        owedCzk,
        paymentStatus: computeTermPaymentStatus(term, payments, term.retainedCzk ?? 0),
        refundableCzk: computeRefundableAmount(dueCzk, paidCzk, term.retainedCzk ?? 0),
        paymentDueAt:
          owedCzk > 0 && term.status === "CONFIRMED"
            ? computeOverviewPaymentDeadline({ ...term, paymentPeriod: application.paymentPeriod })
            : null,
      }
    })
  const amountDueCzk = computeApplicationDue(terms)
  const amountPaidCzk = computeApplicationPaid(terms)
  return {
    ...application,
    terms,
    receipts: groupReceipts(application.terms),
    variableSymbol: variableSymbol(application.number),
    amountDueCzk,
    amountPaidCzk,
    // The amount kept of a cancelled term is not money owed back (D-266).
    amountOwedCzk: computeAmountOwed(
      amountDueCzk,
      amountPaidCzk - terms.reduce((sum, term) => sum + (term.retainedCzk ?? 0), 0),
    ),
    payableCzk: computeSummaryPayableAmount(terms),
    isEditable: isApplicationEditable(application.terms, todayInPrague(now)),
    refundableTermId:
      terms.reduce<PaymentTermSummary | null>(
        (best, term) => (term.refundableCzk > (best?.refundableCzk ?? 0) ? term : best),
        null,
      )?.termId ?? null,
  }
}
