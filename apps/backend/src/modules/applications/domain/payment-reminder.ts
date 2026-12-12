import type { ApplicationTermStatus } from "./evaluation"

export type PaymentReminderCandidate = {
  status: ApplicationTermStatus
  /** Debt of the term (due − paid, see SLOVNIK); zero or negative means nothing to remind of. */
  owedCzk: number
  /** Deadline from `computeOverviewPaymentDeadline`. */
  paymentDeadline: Date
  paymentReminderSentAt: Date | null
  /** The organizer switched reminders off for the whole application. */
  reminderDisabled: boolean
  paymentsModuleEnabled: boolean
}

/**
 * The one definition of "waits for a reminder": the manual send, the scheduler, the count shown
 * before switching the automation on and the selectable rows in Payments all use it.
 */
export function isAwaitingPaymentReminder(candidate: PaymentReminderCandidate, now: Date): boolean {
  return (
    candidate.paymentsModuleEnabled &&
    candidate.status === "CONFIRMED" &&
    candidate.owedCzk > 0 &&
    candidate.paymentDeadline.getTime() <= now.getTime() &&
    candidate.paymentReminderSentAt === null &&
    !candidate.reminderDisabled
  )
}

/**
 * Automation does not nag about a term that has already started; the organizer can still send it
 * by hand.
 */
export function isAutomaticPaymentReminderDue(
  candidate: PaymentReminderCandidate,
  term: { startsOn: Date },
  now: Date,
): boolean {
  return isAwaitingPaymentReminder(candidate, now) && term.startsOn.getTime() > now.getTime()
}
