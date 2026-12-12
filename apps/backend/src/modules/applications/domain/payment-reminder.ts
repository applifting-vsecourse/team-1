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
 * Whether an organizer may send a reminder by hand: the term is in debt past its deadline. A
 * reminder that already went out does not block it, the organizer may repeat it on purpose.
 */
export function isPaymentReminderSendable(candidate: PaymentReminderCandidate, now: Date): boolean {
  return (
    candidate.paymentsModuleEnabled &&
    candidate.status === "CONFIRMED" &&
    candidate.owedCzk > 0 &&
    candidate.paymentDeadline.getTime() <= now.getTime() &&
    !candidate.reminderDisabled
  )
}

/**
 * "Waits for a reminder": sendable and never sent. The scheduler and the count shown before
 * switching the automation on use it, so automation still sends each term once.
 */
export function isAwaitingPaymentReminder(candidate: PaymentReminderCandidate, now: Date): boolean {
  return isPaymentReminderSendable(candidate, now) && candidate.paymentReminderSentAt === null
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
