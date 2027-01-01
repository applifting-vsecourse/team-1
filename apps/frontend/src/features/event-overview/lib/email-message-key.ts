import type { EmailDeliveryIssue } from "@/features/event-overview/api/email-delivery-issues"

const changeMessage = {
  CONFIRMED: "confirmed",
  CONFIRMED_FROM_WAITLIST: "confirmed",
  WAITLISTED: "waitlisted",
  WAITLISTED_AFTER_CONFIRMED: "waitlisted",
  REJECTED: "rejected",
  CANCELLED: "applicationChange",
  NO_BED_FREED: "noBedFreed",
  CANCELLED_BY_ORGANIZER: "applicationChange",
  TERMS_CHANGED: "applicationChange",
} as const

/** The translation key (under `emailDeliveryIssues.messages`) that names the undelivered e-mail. */
export function emailMessageKey({ template, applicationChangeKind }: EmailDeliveryIssue) {
  if (template === "TERM_CANCELLED") return "termCancelled"
  if (template === "PAYMENT_RECEIVED") return "paymentReceived"
  if (template === "SUBMISSION_CONFIRMATION") return "submissionConfirmation"
  if (template === "CHANGE_REQUEST_STATUS") return "changeRequestStatus"
  if (template === "PAYMENT_CORRECTION") return "paymentCorrection"
  if (applicationChangeKind && Object.hasOwn(changeMessage, applicationChangeKind)) {
    return changeMessage[applicationChangeKind as keyof typeof changeMessage]
  }
  return "applicationChange"
}
