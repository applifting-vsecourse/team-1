import { Locale } from "@/core/email/locale"
import { Gender } from "@/shared/domain/gender"
import { EvaluatedTerm } from "./evaluation"
import { EvaluationMode } from "./evaluation-mode"
import type { FixedPaymentDate, PaymentPeriod } from "./payment-deadline"

/** The event behind an application link, with what a submission needs to know. */
export type SubmissionEvent = {
  id: string
  organizationId: string
  organizationName: string
  name: string
  /** `null` while the event has payments off (D-320): no payment details are given. */
  bankAccount: string | null
  /** How a new application is evaluated; fixed once applications open (US-101). */
  evaluationMode: EvaluationMode
  /** Active terms that have no room; the link is closed while any does (US-99). */
  termsWithoutRooms: number
  /** The organizer has not chosen the evaluation mode yet; the link stays closed (US-560). */
  evaluationModePending: boolean
  registrationPaused: boolean
  /** With the term's start it gives the due date of the payment (D-363). */
  paymentPeriod: PaymentPeriod
  terms: {
    id: string
    name: string | null
    /** ISO dates, `2027-07-04`. */
    startsOn: string
    endsOn: string
    number: number
    priceCzk: number
    fixedPaymentDate: FixedPaymentDate
  }[]
}

/** An application to store: one per participant. */
export type NewApplication = {
  accessToken: string
  firstName: string
  lastName: string
  pronouns?: string | null
  birthDate: string
  gender: Gender
  email: string
  phone?: string
  individualAccommodation?: boolean
  accommodationRequest?: string | null
  locale: Locale
  userId: string
  consentAt: Date
  termIds: string[]
}

export type SavedApplication = {
  number: number
  id: string
  accessToken: string
  firstName: string
  terms: EvaluatedTerm[]
  /** A confirmed term counts its payment period from the submission. */
  submittedAt: Date
}
