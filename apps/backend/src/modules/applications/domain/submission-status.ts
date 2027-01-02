import { ApplicationTermStatus } from "./evaluation"
import type { FixedPaymentDate, PaymentPeriod } from "./payment-deadline"
import { buildPaymentDetails, PaymentDetails } from "./payment-details"
import { computeApplicationPaymentStatus, PaymentStatus } from "./pricing"
import { variableSymbol as toVariableSymbol } from "./variable-symbol"

/** One application of a submission as stored — what the confirmation page is built from (US-25). */
export type SubmittedApplicationRecord = {
  id: string
  /** Global sequence, the variable symbol. */
  number: number
  firstName: string
  lastName: string
  terms: {
    termId: string
    /** `Term.number`, part of the term's variable symbol. */
    termNumber: number
    name: string | null
    startsOn: Date
    endsOn: Date
    status: ApplicationTermStatus
    /** Price frozen at evaluation. */
    priceCzk: number
    /** Non-cancelled payment rows of this application in this term. */
    payments: { amountCzk: number }[]
    /** Latest confirmation, or the evaluation: the due date counts from it. */
    confirmedAt: Date | null
    paymentPeriodStartedAt: Date | null
    fixedPaymentDate?: FixedPaymentDate
  }[]
}

export type SubmissionRecord = {
  eventName: string
  /** Account number of the organization that runs the event. */
  /** `null` while the event has payments off (D-320). */
  bankAccount: string | null
  /** The event's payment period: with it the due date of each debt is computed. */
  paymentPeriod: PaymentPeriod
  /** The applicant's e-mail. */
  email: string
  /** The account has no password yet — this submission created it. */
  mustSetPassword: boolean
  /** One per participant, in form order. */
  applications: SubmittedApplicationRecord[]
}

/** Where and how much to pay (summary and per confirmed term) — only for an application with a confirmed term. */
export type ApplicationPayment = PaymentDetails

export type SubmittedApplicationStatus = {
  /** Lets a signed-in owner open the application's detail. */
  id: string
  firstName: string
  lastName: string
  /** Reference for people, `LK-0048`. */
  code: string
  variableSymbol: string
  terms: {
    termId: string
    name: string | null
    /** ISO dates, e.g. "2027-07-04". */
    startsOn: string
    endsOn: string
    status: ApplicationTermStatus
    priceCzk: number
  }[]
  paymentStatus: PaymentStatus
  /** `null` when every term is waitlisted: nothing to pay yet. */
  payment: ApplicationPayment | null
}

export type SubmissionStatus = {
  eventName: string
  email: string
  isNewAccount: boolean
  applications: SubmittedApplicationStatus[]
}

/** Reference for people — initials of the event and the number. Display only. */
export function toApplicationCode(eventName: string, number: number): string {
  const initials = eventName
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^\p{L}]+/u)
    .filter((word) => word.length > 0)
    .map((word) => word[0].toUpperCase())
    .join("")
  // Intentionally its own 4-digit format (LK-0048), not the variable symbol (variable-symbol.ts).
  return `${initials || "P"}-${String(number).padStart(4, "0")}`
}

const toIsoDate = (date: Date): string => date.toISOString().slice(0, 10)

/**
 * Status of one submission for its confirmation page. Every application has
 * its own amount and variable symbol (PO decision 2026-10-21, docs/PROJEKT.md)
 * — nothing is summed across participants. A waitlisted term is only "waiting
 * for confirmation": the place in line is never part of this type.
 */
export function buildSubmissionStatus(record: SubmissionRecord): SubmissionStatus {
  return {
    eventName: record.eventName,
    email: record.email,
    isNewAccount: record.mustSetPassword,
    applications: record.applications.map((application) => {
      const details =
        record.bankAccount === null
          ? null
          : buildPaymentDetails(
              application.number,
              record.bankAccount,
              application.terms,
              record.paymentPeriod,
            )

      return {
        id: application.id,
        firstName: application.firstName,
        lastName: application.lastName,
        code: toApplicationCode(record.eventName, application.number),
        variableSymbol: toVariableSymbol(application.number),
        terms: [...application.terms]
          .sort((a, b) => a.startsOn.getTime() - b.startsOn.getTime())
          .map((term) => ({
            termId: term.termId,
            name: term.name,
            startsOn: toIsoDate(term.startsOn),
            endsOn: toIsoDate(term.endsOn),
            status: term.status,
            priceCzk: term.priceCzk,
          })),
        paymentStatus: computeApplicationPaymentStatus(application.terms),
        payment: details,
      }
    }),
  }
}
