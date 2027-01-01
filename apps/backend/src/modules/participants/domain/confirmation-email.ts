import { formatCzk } from "@/core/email/format-czk"
import { Locale } from "@/core/email/locale"
import type { ApplicationChangeProps } from "@/core/email/templates/application-change"
import type { ConfirmationWithdrawnProps } from "@/core/email/templates/application-change-confirmation-withdrawn"
import type { ConfirmationApplicationProps } from "@/core/email/templates/application-confirmation"
import {
  SavedApplication,
  SubmissionEvent,
} from "@/modules/applications/domain/application-submission"
import { buildPaymentDetails } from "@/modules/applications/domain/payment-details"
import {
  computePayableAmount,
  computeSelectionPrice,
  computeTermDue,
} from "@/modules/applications/domain/pricing"
import { formatDay, formatTermDates, termLabel } from "@/modules/applications/domain/term-label"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import {
  ApplicationChange,
  SubmissionConfirmation,
  SubmittedApplication,
} from "@/modules/participants/domain/submission-confirmation"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"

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
  bankAccount: string | null,
  locale: SubmissionConfirmation["locale"],
): Payment | null {
  // Payments off (D-320): the e-mail has no payment block, as for a term that owes nothing.
  if (bankAccount === null) return null
  const confirmed = application.terms.filter(
    (term) => term.status === "CONFIRMED" && (term.owedCzk === undefined || term.owedCzk > 0),
  )
  if (confirmed.length === 0) return null
  const [first] = confirmed
  const deadline = confirmed
    .flatMap((term) => (term.paymentDeadline ? [term.paymentDeadline] : []))
    .sort()[0]
  const termNumber =
    confirmed.length === 1 && first.owedCzk !== undefined ? first.termNumber : undefined
  return {
    amount: formatCzk(
      computeSelectionPrice(confirmed.map((term) => term.owedCzk ?? computeTermDue(term))),
      locale,
    ),
    bankAccount,
    variableSymbol: variableSymbol(application.number, termNumber),
    // Several debts: the nearest date, as "Moje přihláška" shows it.
    dueDate: deadline ? formatDay(toPragueWallTime(new Date(deadline)).slice(0, 10), locale) : null,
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

/** Current confirmed terms, including those outside the message. */
export type ChangeEmailBalances = {
  terms: { termNumber: number; owedCzk: number }[]
  /** Older queued status changes identify their term via the stored transition. */
  changedTermNumber?: number
}

export function canRequestChangePayment(change: ApplicationChange): boolean {
  return (
    change.isAmountChanged &&
    (change.kind === "CONFIRMED" ||
      change.kind === "CONFIRMED_FROM_WAITLIST" ||
      change.kind === "TERMS_CHANGED")
  )
}

function changePayment(
  change: ApplicationChange,
  { terms, changedTermNumber }: ChangeEmailBalances,
): ApplicationChangeProps["payment"] {
  const { application, bankAccount, locale } = change
  // Payments off (D-320): no payment block in the change e-mail either.
  if (bankAccount === null) return null
  const amounts = new Map(terms.map(({ termNumber, owedCzk }) => [termNumber, owedCzk]))
  const announcedTerms = application.terms.filter((term) => {
    const isInMessage =
      changedTermNumber === undefined
        ? term.includedInChange === true
        : term.termNumber === changedTermNumber
    return isInMessage && term.status === "CONFIRMED"
  })
  const payableTerms = announcedTerms.flatMap((term) => {
    const owedCzk = amounts.get(term.termNumber) ?? 0
    return owedCzk > 0 ? [{ ...term, owedCzk }] : []
  })
  const [first] = payableTerms
  if (!first) return null
  if (payableTerms.length === 1) {
    return {
      amount: formatCzk(first.owedCzk, locale),
      bankAccount,
      variableSymbol: variableSymbol(
        application.number,
        terms.length > 1 ? first.termNumber : undefined,
      ),
      terms: [],
    }
  }

  const details = payableTerms.map((term) => ({
    name: term.name,
    amount: formatCzk(term.owedCzk, locale),
    variableSymbol: variableSymbol(application.number, term.termNumber),
  }))
  // An application-wide payment can reach another confirmed term if its balance changes.
  const announcedNumbers = new Set(announcedTerms.map((term) => term.termNumber))
  if (terms.some((term) => !announcedNumbers.has(term.termNumber))) {
    return { bankAccount, terms: details }
  }
  return {
    amount: formatCzk(computePayableAmount(payableTerms.map((term) => term.owedCzk)), locale),
    bankAccount,
    variableSymbol: variableSymbol(application.number),
    terms: details,
  }
}

/** Props of the change e-mail, with current debt only for the terms it confirms. */
export function buildChangeProps(
  change: ApplicationChange & { kind: ApplicationChangeProps["kind"] },
  frontendUrl: string,
  balances: ChangeEmailBalances = { terms: [] },
): ApplicationChangeProps {
  const { application } = change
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
    payment: canRequestChangePayment(change) ? changePayment(change, balances) : null,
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
  event: Pick<SubmissionEvent, "name" | "organizationName" | "bankAccount" | "paymentPeriod"> & {
    terms: (Pick<SubmissionEvent["terms"][number], "id" | "name" | "startsOn" | "endsOn"> &
      Pick<SubmissionEvent["terms"][number], "number" | "fixedPaymentDate">)[]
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
    applications: saved.map((application) => {
      const eventTerms = application.terms.map((term) => {
        const eventTerm = termsById.get(term.termId)
        // A missing term must not fall back to number 0 (= the summary variable symbol).
        if (!eventTerm) throw new Error(`Term ${term.termId} is missing in the event`)
        return { term, eventTerm }
      })
      // The function "Moje přihláška" and the page after sending use: nothing is computed twice.
      const deadlines = new Map(
        buildPaymentDetails(
          application.number,
          "",
          eventTerms.map(({ term, eventTerm }) => ({
            termId: term.termId,
            termNumber: eventTerm.number,
            startsOn: new Date(`${eventTerm.startsOn}T00:00:00Z`),
            status: term.status,
            priceCzk: term.priceCzk,
            payments: [],
            confirmedAt: application.submittedAt,
            fixedPaymentDate: eventTerm.fixedPaymentDate,
          })),
          event.paymentPeriod,
        )?.terms.map(({ termId, paymentDeadline }) => [termId, paymentDeadline] as const) ?? [],
      )
      return {
        number: application.number,
        firstName: application.firstName,
        lastName: lastNames.get(application.accessToken) ?? "",
        accessToken: application.accessToken,
        terms: eventTerms.map(({ term, eventTerm }) => ({
          name: termLabel(eventTerm, locale),
          dates: formatTermDates(eventTerm.startsOn, eventTerm.endsOn, locale),
          termNumber: eventTerm.number,
          status: term.status,
          priceCzk: term.priceCzk,
          paymentDeadline: deadlines.get(term.termId)?.toISOString() ?? null,
        })),
      }
    }),
  }
}
