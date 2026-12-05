export const APPLICATION_STATUS_LABEL = {
  TO_EVALUATE: "toEvaluate",
  CONFIRMED: "confirmed",
  WAITLISTED: "waitlisted",
  CANCELLED: "cancelled",
  ARCHIVED: "archived",
} as const

export const APPLICATION_PAYMENT_LABEL = {
  NOTHING_DUE: "nothingDue",
  UNPAID: "unpaid",
  PARTIALLY_PAID: "partial",
  PAID: "paid",
  OVERPAID: "overpaid",
} as const
