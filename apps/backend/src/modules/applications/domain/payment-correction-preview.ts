import { ApplicationTermStatus } from "./evaluation"
import {
  computePaymentDeadline,
  type FixedPaymentDate,
  type PaymentPeriod,
} from "./payment-deadline"
import { planPaymentDebtRenewal } from "./payment-debt-renewal"
import {
  allocatePayment,
  computeAmountDue,
  computeAmountOwed,
  computeAmountPaid,
  computeRefundableAmount,
  computeTermDue,
  computeTermOwed,
  computeTermPaid,
} from "./pricing"

type PreviewTerm = {
  applicationTermId: string
  termId: string
  termNumber: number
  startsOn: Date
  fixedPaymentDate?: FixedPaymentDate
  status: ApplicationTermStatus
  priceCzk: number
  /** The amount kept of a cancelled term (D-266); 0 without one. */
  retainedCzk?: number
  payments: { receiptId: string; amountCzk: number }[]
}

export type PaymentCorrectionPreview = {
  amountOwedCzk: number
  terms: {
    termId: string
    owedCzk: number
    changeCzk: number
    allocatedCzk: number
    newPaymentDueAt?: Date | null
  }[]
}

type PreviewResult =
  | { ok: true; preview: PaymentCorrectionPreview }
  | {
      ok: false
      maximum?: number
      errorCode:
        | "REFUND_TERM_REQUIRED"
        | "PAYMENT_TERM_NOT_IN_APPLICATION"
        | "REFUND_EXCEEDS_OVERPAYMENT"
        | "VALIDATION_FAILED"
    }

/** Simulates the same whole-receipt cancellation and allocation as a saved correction. */
export function computePaymentCorrectionPreview(input: {
  terms: PreviewTerm[]
  paymentPeriod: PaymentPeriod
  previewedAt: Date
  receiptId: string
  termId?: string
  amountCzk: number
  isRefund: boolean
}): PreviewResult {
  const remaining = input.terms.map((term) => ({
    ...term,
    payments: term.payments.filter((row) => row.receiptId !== input.receiptId),
  }))
  const target = remaining.find((term) => term.termId === input.termId)
  if (input.isRefund && input.termId === undefined)
    return { ok: false, errorCode: "REFUND_TERM_REQUIRED" }
  if (input.termId !== undefined && !target)
    return { ok: false, errorCode: "PAYMENT_TERM_NOT_IN_APPLICATION" }
  if (input.isRefund && target) {
    const maximum = computeRefundableAmount(
      computeTermDue(target),
      computeTermPaid(target.payments),
      target.retainedCzk,
    )
    if (input.amountCzk > maximum)
      return { ok: false, errorCode: "REFUND_EXCEEDS_OVERPAYMENT", maximum }
  }

  const rows = target
    ? [
        {
          applicationTermId: target.applicationTermId,
          amountCzk: input.isRefund ? -input.amountCzk : input.amountCzk,
        },
      ]
    : allocatePayment(
        input.amountCzk,
        remaining.map((term) => ({ ...term, owedCzk: computeTermOwed(term, term.payments) })),
      )
  if (rows.length === 0) return { ok: false, errorCode: "VALIDATION_FAILED" }
  const before = input.terms
    .filter((term) => term.status === "CONFIRMED")
    .map((term) => ({
      id: term.termId,
      owedCzk: computeTermOwed(term, term.payments),
    }))
  const terms = remaining.map((term, index) => {
    const allocation = rows.find((row) => row.applicationTermId === term.applicationTermId)
    const payments = allocation ? [...term.payments, allocation] : term.payments
    const owedCzk = computeTermOwed(term, payments)
    return {
      termId: term.termId,
      owedCzk,
      allocatedCzk: allocation?.amountCzk ?? 0,
      changeCzk: owedCzk - computeTermOwed(input.terms[index], input.terms[index].payments),
    }
  })
  const renewal = planPaymentDebtRenewal(
    before,
    terms.map((term) => ({ id: term.termId, owedCzk: term.owedCzk })),
  )
  return {
    ok: true,
    preview: {
      amountOwedCzk: computeAmountOwed(
        computeAmountDue(remaining),
        computeAmountPaid([...remaining.flatMap((term) => term.payments), ...rows]),
      ),
      terms: terms.map((term, index) => ({
        ...term,
        newPaymentDueAt: renewal?.renewedTermIds.includes(term.termId)
          ? computePaymentDeadline({
              ...remaining[index],
              paymentPeriod: input.paymentPeriod,
              paymentPeriodStartedAt: input.previewedAt,
            })
          : undefined,
      })),
    },
  }
}
