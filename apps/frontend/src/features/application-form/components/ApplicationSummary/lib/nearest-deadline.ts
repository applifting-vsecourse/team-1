import type { SubmittedApplication } from "@/features/application-form/api/submissionStatus"

/** The nearest due date of what is still owed — the one "Moje přihláška" puts on its payment task. */
export function nearestDeadline(payment: NonNullable<SubmittedApplication["payment"]>) {
  return (
    payment.terms
      .filter(({ owedCzk }) => owedCzk > 0)
      .flatMap(({ paymentDeadline }) => (paymentDeadline ? [paymentDeadline] : []))
      .sort()[0] ?? null
  )
}
