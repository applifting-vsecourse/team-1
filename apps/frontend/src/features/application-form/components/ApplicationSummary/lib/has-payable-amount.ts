import type { SubmittedApplication } from "@/features/application-form/api/submissionStatus"

export function hasPayableAmount(application: SubmittedApplication) {
  return (application.payment?.summary.payableCzk ?? 0) > 0
}
