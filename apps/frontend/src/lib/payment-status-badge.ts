/** Badge variant of a term's payment status; a waitlisted term without money shows its own. */
export const paymentStatusBadge = {
  NOTHING_DUE: "secondary",
  UNPAID: "critical",
  PARTIALLY_PAID: "attention",
  PAID: "success",
  OVERPAID: "warning",
  WAITLISTED: "waitlist",
} as const
