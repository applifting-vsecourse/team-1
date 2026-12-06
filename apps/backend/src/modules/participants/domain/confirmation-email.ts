import { formatCzk } from "@/core/email/format-czk"
import { Locale } from "@/core/email/locale"
import type { ApplicationChangeProps } from "@/core/email/templates/application-change"
import type { ConfirmationWithdrawnProps } from "@/core/email/templates/application-change-confirmation-withdrawn"
import type { ConfirmationApplicationProps } from "@/core/email/templates/application-confirmation"
import { SavedApplication } from "@/modules/applications/domain/application-submission"
import { computeSelectionPrice, computeTermDue } from "@/modules/applications/domain/pricing"
import { formatTermDates, termLabel } from "@/modules/applications/domain/term-label"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import {
  ApplicationChange,
  SubmissionConfirmation,
  SubmittedApplication,
} from "@/modules/participants/domain/submission-confirmation"

/** The applicant's confirmation page of one application (US-25). */
export const confirmationUrl = (frontendUrl: string, accessToken: string): string =>
  `${frontendUrl}/apply/confirmation/${encodeURIComponent(accessToken)}`

export const loginUrl = (frontendUrl: string): string => `${frontendUrl}/participant/login`

type Payment = NonNullable<ConfirmationApplicationProps["payment"]>

/**
 * Payment details of one application: only when a term is confirmed. The amount is the
 * pricing domain's amount due under the summary symbol `…000`; with several confirmed
 * terms each one is listed with its own symbol too (US-137). Payments of several
 * applications never add up.
 */
function paymentOf(
  application: SubmittedApplication,
  bankAccount: string,
  locale: SubmissionConfirmation["locale"],
): Payment | null {
  const confirmed = application.terms.filter(
    (term) => term.status === "CONFIRMED" && (term.owedCzk === undefined || term.owedCzk > 0),
  )
  if (confirmed.length === 0) return null
  const [first] = confirmed
  const termNumber =
    confirmed.length === 1 && first.owedCzk !== undefined ? first.termNumber : undefined
  return {
    amount: formatCzk(
      computeSelectionPrice(confirmed.map((term) => term.owedCzk ?? computeTermDue(term))),
      locale,
    ),
    bankAccount,
    variableSymbol: variableSymbol(application.number, termNumber),
    terms:
      confirmed.length > 1
        ? confirmed.map((term) => ({
            name: term.name,
            amount: formatCzk(term.owedCzk ?? computeTermDue(term), locale),
            variableSymbol: variableSymbol(application.number, term.termNumber),
          }))
        : [],
  }
}

/** A submission only knows evaluated terms; a cancelled one never appears in the summary. */
const termsOf = (application: SubmittedApplication): ConfirmationApplicationProps["terms"] =>
  application.terms.flatMap(({ name, dates, status }) =>
    status === "CANCELLED" || status === "ARCHIVED" ? [] : [{ name, dates, status }],
  )

export function buildConfirmationApplications(
  confirmation: SubmissionConfirmation,
  frontendUrl: string,
): ConfirmationApplicationProps[] {
  return confirmation.applications.map((application) => ({
    name: `${application.firstName} ${application.lastName}`,
    terms: termsOf(application),
    payment: paymentOf(application, confirmation.bankAccount, confirmation.locale),
    confirmationUrl: confirmationUrl(frontendUrl, application.accessToken),
  }))
}

/** The kinds that payment details can belong to: where the application became confirmed. */
const PAYING_KINDS: ApplicationChange["kind"][] = [
  "CONFIRMED",
  "CONFIRMED_FROM_WAITLIST",
  "TERMS_CHANGED",
]

/**
 * Props of the change e-mail; the payment details only when the amount due changed because
 * the application became confirmed (EMAILY.md, rows 2 and 5) — never in a cancelled or
 * waitlisted one, which owes nothing.
 */
export function buildChangeProps(
  change: ApplicationChange & { kind: ApplicationChangeProps["kind"] },
  frontendUrl: string,
): ApplicationChangeProps {
  const { application } = change
  const payment =
    change.isAmountChanged && PAYING_KINDS.includes(change.kind)
      ? paymentOf(application, change.bankAccount, change.locale)
      : null
  // An application-wide symbol can allocate a payment to an older term outside this change.
  const isScopedToSeveralTerms =
    payment &&
    payment.terms.length > 0 &&
    application.terms.some((term) => term.owedCzk !== undefined)
  return {
    locale: change.locale,
    eventName: change.eventName,
    organizationName: change.organizationName,
    name: `${application.firstName} ${application.lastName}`,
    gender: change.gender,
    term: change.termName,
    kind: change.kind,
    hadPayment: change.hadPayment,
    terms:
      change.kind === "TERMS_CHANGED"
        ? application.terms.flatMap(({ name, dates, includedInChange, status }) =>
            status === "ARCHIVED" || includedInChange === false ? [] : [{ name, dates, status }],
          )
        : [],
    payment: isScopedToSeveralTerms
      ? { bankAccount: payment.bankAccount, terms: payment.terms }
      : payment,
    confirmationUrl: confirmationUrl(frontendUrl, application.accessToken),
  }
}

/** Props of the e-mails without payment details: no. 13 (and no. 15 once a term can be cancelled). */
export function buildTermNoticeProps(
  change: ApplicationChange,
  frontendUrl: string,
): ConfirmationWithdrawnProps {
  const { application } = change
  return {
    locale: change.locale,
    eventName: change.eventName,
    organizationName: change.organizationName,
    name: `${application.firstName} ${application.lastName}`,
    gender: change.gender,
    term: change.termName,
    confirmationUrl: confirmationUrl(frontendUrl, application.accessToken),
  }
}

/**
 * The summary of one submission of the form from what the transaction stored: one message,
 * however many participants were signed up.
 */
export function buildSubmissionConfirmation(input: {
  event: {
    name: string
    organizationName: string
    bankAccount: string
    terms: { id: string; name: string | null; startsOn: string; endsOn: string; number: number }[]
  }
  email: string
  locale: Locale
  mustSetPassword: boolean
  submitted: { accessToken: string; lastName: string }[]
  saved: SavedApplication[]
}): SubmissionConfirmation {
  const { event, email, locale, mustSetPassword, submitted, saved } = input
  const termsById = new Map(event.terms.map((term) => [term.id, term]))
  const lastNames = new Map(submitted.map((a) => [a.accessToken, a.lastName]))
  return {
    email,
    locale,
    eventName: event.name,
    organizationName: event.organizationName,
    bankAccount: event.bankAccount,
    mustSetPassword,
    applications: saved.map((application) => ({
      number: application.number,
      firstName: application.firstName,
      lastName: lastNames.get(application.accessToken) ?? "",
      accessToken: application.accessToken,
      terms: application.terms.map((term) => {
        const eventTerm = termsById.get(term.termId)
        // A missing term must not fall back to number 0 (= the summary variable symbol).
        if (!eventTerm) throw new Error(`Term ${term.termId} is missing in the event`)
        return {
          name: termLabel(eventTerm, locale),
          dates: formatTermDates(eventTerm.startsOn, eventTerm.endsOn, locale),
          termNumber: eventTerm.number,
          status: term.status,
          priceCzk: term.priceCzk,
        }
      }),
    })),
  }
}
