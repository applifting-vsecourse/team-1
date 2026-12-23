import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"

export type RecordType = "payment" | "refund"
export const WHOLE_APPLICATION = "all"

export function paymentScope(application: PaymentApplication, term: PaymentTerm | undefined) {
  return term
    ? {
        due: term.dueCzk,
        paid: term.paidCzk,
        owed: term.owedCzk,
        payable: Math.max(0, term.owedCzk),
      }
    : {
        due: application.amountDueCzk,
        paid: application.amountPaidCzk,
        // The net balance would let an overpayment of one term reduce the debt of another.
        owed: application.payableCzk > 0 ? application.payableCzk : application.amountOwedCzk,
        payable: application.payableCzk,
      }
}

export function paymentAmount({
  amount,
  amountMode,
  payable,
  isRefund,
  overpayment,
}: {
  amount: string
  amountMode: string
  payable: number
  isRefund: boolean
  overpayment: number
}) {
  const unspaced = amount.replace(/\s/g, "")
  const normalized = /^\d{1,3}(,\d{3})+$/.test(unspaced) ? unspaced.replace(/,/g, "") : unspaced
  const parsed = normalized === "" ? undefined : Number(normalized)
  // What a summary payment settles: an overpayment of another term does not reduce it.
  const remaining = Math.max(0, payable)
  const isCustomAmount = isRefund || amountMode === "custom" || remaining === 0
  const receipt = isCustomAmount ? parsed : remaining
  const isValid =
    (!isCustomAmount || /^\d+$/.test(normalized)) &&
    receipt !== undefined &&
    Number.isInteger(receipt) &&
    receipt > 0 &&
    receipt <= 2147483647 &&
    (!isRefund || receipt <= overpayment)
  // The text under an invalid amount: over the limit of a refund, or not a positive whole number.
  const isOverLimit =
    isRefund && receipt !== undefined && Number.isInteger(receipt) && receipt > overpayment
  return { isCustomAmount, remaining, receipt: isValid ? receipt : undefined, isOverLimit }
}
