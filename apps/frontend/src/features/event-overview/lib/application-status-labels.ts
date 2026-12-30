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

// Each status has its own colour; the waitlist and the cancelled ones use tokens the badge has no variant for.
export const APPLICATION_STATUS_BADGE = {
  TO_EVALUATE: { variant: "neutral", className: undefined },
  CONFIRMED: { variant: "success", className: undefined },
  WAITLISTED: { variant: "waitlist", className: undefined },
  ARCHIVED: { variant: "secondary", className: undefined },
  CANCELLED: { variant: "inactive", className: undefined },
} as const
