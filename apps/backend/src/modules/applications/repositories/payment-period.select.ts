import type { PaymentPeriod } from "@/modules/applications/domain/payment-deadline"

export const FIXED_PAYMENT_DATE_SELECT = {
  paymentDueOn: true,
  paymentDateChanges: { select: { previousDueOn: true, changedAt: true } },
} as const

export const LATEST_CONFIRMATION_SELECT = {
  where: { toStatus: "CONFIRMED" },
  orderBy: { createdAt: "desc" },
  take: 1,
  select: { createdAt: true },
} as const

/** Event fields every payment deadline is computed from. */
export const PAYMENT_PERIOD_SELECT = {
  paymentPeriodDays: true,
  paymentPeriodChanges: { select: { previousDays: true, changedAt: true } },
} as const

export const toPaymentPeriod = (event: {
  paymentPeriodDays: number
  paymentPeriodChanges: PaymentPeriod["changes"]
}): PaymentPeriod => ({ days: event.paymentPeriodDays, changes: event.paymentPeriodChanges })
