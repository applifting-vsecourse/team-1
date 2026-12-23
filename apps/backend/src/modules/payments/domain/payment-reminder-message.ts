import { Locale } from "@/core/email/locale"
import type { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import {
  computeOverviewPaymentDeadline,
  type FixedPaymentDate,
  type PaymentPeriod,
} from "@/modules/applications/domain/payment-deadline"
import {
  isAutomaticPaymentReminderDue,
  isAwaitingPaymentReminder,
  isPaymentReminderSendable,
  PaymentReminderCandidate,
} from "@/modules/applications/domain/payment-reminder"
import { computePayableAmount, computeTermOwed } from "@/modules/applications/domain/pricing"
import { termLabel } from "@/modules/applications/domain/term-label"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import { PaymentOverdueMessage } from "@/modules/participants/domain/queued-email"

/** One confirmed term of an application as the reminder logic needs it. */
export type ReminderTerm = {
  applicationTermId: string
  applicationId: string
  organizationId: string
  eventId: string
  applicationNumber: number
  termNumber: number
  firstName: string
  lastName: string
  termName: string | null
  startsOn: Date
  endsOn: Date
  status: ApplicationTermStatus
  priceCzk: number
  evaluatedAt: Date
  confirmedAt: Date | null
  paymentPeriodStartedAt: Date | null
  fixedPaymentDate?: FixedPaymentDate
  paymentReminderSentAt: Date | null
  reminderDisabled: boolean
  paymentsModuleEnabled: boolean
  paymentPeriod: PaymentPeriod
  payments: { amountCzk: number }[]
}

export function owedCzk(term: ReminderTerm): number {
  return computeTermOwed({ status: term.status, priceCzk: term.priceCzk }, term.payments)
}

function candidate(term: ReminderTerm): PaymentReminderCandidate {
  return {
    status: term.status,
    owedCzk: owedCzk(term),
    paymentDeadline: computeOverviewPaymentDeadline({
      confirmedAt: term.confirmedAt ?? term.evaluatedAt,
      paymentPeriodStartedAt: term.paymentPeriodStartedAt,
      startsOn: term.startsOn,
      fixedPaymentDate: term.fixedPaymentDate,
      paymentPeriod: term.paymentPeriod,
    }),
    paymentReminderSentAt: term.paymentReminderSentAt,
    reminderDisabled: term.reminderDisabled,
    paymentsModuleEnabled: term.paymentsModuleEnabled,
  }
}

export const isWaitingForReminder = (term: ReminderTerm, now: Date): boolean =>
  isAwaitingPaymentReminder(candidate(term), now)

export const isSendableByHand = (term: ReminderTerm, now: Date): boolean =>
  isPaymentReminderSendable(candidate(term), now)

export const isDueForAutomaticReminder = (term: ReminderTerm, now: Date): boolean =>
  isAutomaticPaymentReminderDue(candidate(term), term, now)

/** E-mail no. 14: one message per application, naming only the terms past their deadline. */
export function paymentOverdueMessage(
  context: {
    email: string
    accessToken: string
    locale: Locale
    eventName: string
    organizationName: string
    bankAccount: string
    number: number
    firstName: string
    lastName: string
  },
  terms: [ReminderTerm, ...ReminderTerm[]],
  /** Whether the message names every term of the application that owes something. */
  isWholeDebt: boolean,
): PaymentOverdueMessage {
  const toDebt = (term: ReminderTerm) => ({
    termLabel: termLabel(
      { name: term.termName, startsOn: term.startsOn, endsOn: term.endsOn },
      context.locale,
    ),
    amountCzk: owedCzk(term),
    variableSymbol: variableSymbol(context.number, term.termNumber),
  })
  const [head, ...tail] = terms
  return {
    email: context.email,
    accessToken: context.accessToken,
    locale: context.locale,
    eventName: context.eventName,
    organizationName: context.organizationName,
    participant: `${context.firstName} ${context.lastName}`,
    amountDueCzk: computePayableAmount(terms.map(owedCzk)),
    bankAccount: context.bankAccount,
    // A payment under the shared symbol settles the oldest debt first (D-087), so it may pay a term
    // the message does not name; it is offered only when the message names all of them.
    applicationSymbol: isWholeDebt ? variableSymbol(context.number) : undefined,
    terms: [toDebt(head), ...tail.map(toDebt)],
  }
}
