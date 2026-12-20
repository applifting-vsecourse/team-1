import type { PaymentPeriod } from "@/modules/applications/domain/payment-deadline"

/** Event fields every payment deadline is computed from. */
export const PAYMENT_PERIOD_SELECT = {
  paymentPeriodDays: true,
  paymentPeriodChanges: { select: { previousDays: true, changedAt: true } },
} as const

export const toPaymentPeriod = (event: {
  paymentPeriodDays: number
  paymentPeriodChanges: PaymentPeriod["changes"]
}): PaymentPeriod => ({ days: event.paymentPeriodDays, changes: event.paymentPeriodChanges })
