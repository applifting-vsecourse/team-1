import { Locale } from "@/core/email/locale"
import { Gender } from "@/shared/domain/gender"
import { EvaluatedTerm } from "./evaluation"
import type { FixedPaymentDate, PaymentPeriod } from "./payment-deadline"

/** The event behind an application link, with what a submission needs to know. */
export type SubmissionEvent = {
  id: string
  organizationId: string
  /** Active terms that have no room; the link is closed while any does (US-99). */
  termsWithoutRooms: number
  /** The organizer has not chosen the evaluation mode yet; the link stays closed (US-560). */
  evaluationModePending: boolean
  registrationPaused: boolean
  terms: {
    id: string
    startsOn: string
    endsOn: string
    priceCzk: number
  }[]
}

/** The confirmation uses the settings in force when the application was saved. */
export type ConfirmationEvent = {
  name: string
  organizationName: string
  /** Payments off: the confirmation must omit payment details. */
  bankAccount: string | null
  paymentPeriod: PaymentPeriod
  terms: {
    id: string
    name: string | null
    startsOn: Date
    endsOn: Date
    number: number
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
