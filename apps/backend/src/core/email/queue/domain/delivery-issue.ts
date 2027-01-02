import { EMAIL_JOB_OUTDATED } from "@/core/email/queue/email-job.repository"

// Both the overview and the bell include a superseded message if it might already have gone out.
export const DELIVERY_ISSUES = [
  { status: "UNCERTAIN", excludedError: null },
  { status: "FAILED", excludedError: EMAIL_JOB_OUTDATED },
] as const

const ORGANIZER_NOTIFICATION = {
  accountType: "ORGANIZER",
  type: "EMAIL_DELIVERY",
  kind: "EMAIL_DELIVERY_ISSUE",
} as const

export type DeliveryIssueNotification = typeof ORGANIZER_NOTIFICATION

export function deliveryIssueNotification(
  status: "FAILED" | "UNCERTAIN",
  error: string,
): DeliveryIssueNotification | null {
  return DELIVERY_ISSUES.some((rule) => rule.status === status && rule.excludedError !== error)
    ? ORGANIZER_NOTIFICATION
    : null
}
