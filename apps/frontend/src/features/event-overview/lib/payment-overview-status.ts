import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"

export function getDisplayedPaymentStatus(entry: PaymentOverviewEntry) {
  return entry.paymentStatus === "OVERPAID" || entry.paymentStatus === "NOTHING_DUE"
    ? "PAID"
    : entry.paymentStatus
}
