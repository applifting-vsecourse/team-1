import type { Payment, PaymentApplication } from "@/features/event-overview/api/payments"

/** One line per term a receipt was split to, in the order of the receipts. */
export function paymentLines({ payments, terms }: Pick<PaymentApplication, "payments" | "terms">) {
  return payments.flatMap((payment) =>
    payment.rows.map((row) => ({
      id: `${payment.id}-${row.termId}`,
      payment,
      amountCzk: row.amountCzk,
      term: terms.find((candidate) => candidate.termId === row.termId),
      mark: markOf(payment, payments),
    })),
  )
}
export type PaymentLine = ReturnType<typeof paymentLines>[number]

/** What happened to the receipt since, as the key of its label. */
function markOf(
  payment: Payment,
  payments: Payment[],
): "payment.correctedOriginal" | "payment.cancelledHistory" | "payment.correctionHistory" | null {
  if (payment.cancelledAt) {
    return payments.some((other) => other.correctsReceiptId === payment.id)
      ? "payment.correctedOriginal"
      : "payment.cancelledHistory"
  }
  return payment.correctsReceiptId ? "payment.correctionHistory" : null
}
