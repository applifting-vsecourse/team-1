import type { TermStatus } from "@/features/application-form/api/submissionStatus"

export const BADGES = {
  CONFIRMED: { variant: "positive", label: "confirmation.status.confirmed" },
  TO_EVALUATE: { variant: "neutral", label: "confirmation.status.toEvaluate" },
  WAITLISTED: { variant: "waitlist", label: "confirmation.status.waitlisted" },
  CANCELLED: { variant: "inactive", label: "confirmation.status.cancelled" },
  ARCHIVED: { variant: "inactive", label: "confirmation.status.archived" },
} as const satisfies Record<TermStatus, unknown>
