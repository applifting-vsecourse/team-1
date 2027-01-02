import { Locale } from "@/core/email/locale"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  NewApplication,
  SavedApplication,
  SubmissionEvent,
} from "@/modules/applications/domain/application-submission"
import { evaluateManualSubmission } from "@/modules/applications/domain/manual-submission"
import { isOpenForApplications } from "@/modules/applications/domain/public-event"
import { evaluateSubmission, isValidBirthDate } from "@/modules/applications/domain/submission"
import { hasEndedTerm } from "@/modules/applications/domain/term-ended"
import { termAcceptsSelection } from "@/modules/applications/domain/term-selection-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  ApplicationsRepository,
  ApplicationToSave,
  PaymentSettings,
} from "@/modules/applications/repositories/applications.repository"
import { buildSubmissionConfirmation } from "@/modules/participants/domain/confirmation-email"
import { ParticipantAccountsService } from "@/modules/participants/services/participant-accounts.service"
import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import { Identity } from "@/shared/auth/domain/identity"
import { normalizeAccommodation } from "@/shared/domain/accommodation"
import { Gender } from "@/shared/domain/gender"
import { isValidPhone, normalizePhone } from "@/shared/domain/phone"
import { normalizePronouns } from "@/shared/domain/pronouns"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { KeyedMutex } from "@/shared/utils/keyed-mutex"
import { generateToken } from "@/shared/utils/token"
import { HttpStatus, Injectable } from "@nestjs/common"
import { RegistrationLaunchService } from "./registration-launch.service"

export type SubmitApplicationInput = {
  email: string
  participants: {
    firstName: string
    lastName: string
    pronouns?: string | null
    birthDate: string
    gender: Gender
    individualAccommodation?: boolean
    accommodationRequest?: string | null
    termIds: string[]
  }[]
}

export type ManualApplicationInput = {
  email: string
  phone?: string | null
  consent: true
  pronouns?: string | null
  firstName: string
  lastName: string
  birthDate: string
  gender: Gender
  individualAccommodation?: boolean
  accommodationRequest?: string | null
  terms: { termId: string; status: "CONFIRMED" | "WAITLISTED" }[]
  confirmOverCapacity?: boolean
}

function requireAcceptingApplications(event: SubmissionEvent | null): SubmissionEvent {
  if (
    !event ||
    !isOpenForApplications({
      termCount: event.terms.length,
      termsWithoutRooms: event.termsWithoutRooms,
      evaluationModePending: event.evaluationModePending,
    })
  ) {
    throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
  }
  if (event.registrationPaused) {
    throw new AppException(HttpStatus.CONFLICT, "REGISTRATION_PAUSED")
  }
  return event
}

/** The event as the payment deadline of a confirmation must see it: settings read under the lock. */
function withCurrentPayment(
  event: SubmissionEvent,
  bankAccount: string | null,
  payment: PaymentSettings,
) {
  return {
    ...event,
    bankAccount,
    paymentPeriod: payment.paymentPeriod,
    terms: event.terms.map((term) => ({
      ...term,
      fixedPaymentDate: payment.fixedPaymentDates.get(term.id) ?? term.fixedPaymentDate,
    })),
  }
}

@Injectable()
export class ApplicationsService {
  private readonly eventLocks = new KeyedMutex()

  constructor(
    private readonly repository: ApplicationsRepository,
    private readonly accounts: ParticipantAccountsService,
    private readonly emailQueue: QueuedEmailDispatcher,
    private readonly access: OrganizationAccessService,
    private readonly registration: RegistrationLaunchService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** Manual creation shares duplicate checks, transaction locks, account setup and e-mail with public submission. */
  async submitByOrganizer(
    user: Identity,
    eventId: string,
    input: ManualApplicationInput,
    locale: Locale,
  ): Promise<SavedApplication> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const event = await this.repository.findEventForOrganizer(eventId, organizationId)
    if (
      !event ||
      !isOpenForApplications({
        termCount: event.terms.length,
        termsWithoutRooms: event.termsWithoutRooms,
        evaluationModePending: event.evaluationModePending,
      })
    ) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    // The phone is optional; a filled-in one has to be a phone.
    const phone = normalizePhone(input.phone)
    if (!isValidPhone(phone)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_PHONE")
    }
    const prices = new Map(event.terms.map(({ id, priceCzk }) => [id, priceCzk]))
    const requestedIds = input.terms.map(({ termId }) => termId)
    if (
      !isValidBirthDate(input.birthDate) ||
      requestedIds.length === 0 ||
      new Set(requestedIds).size !== requestedIds.length ||
      requestedIds.some((id) => !prices.has(id))
    ) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    // A term that is over takes no applications, not even from the organizer; checked before the
    // account is created and the confirmation e-mail goes out.
    const today = todayInPrague(new Date()).toISOString().slice(0, 10)
    if (hasEndedTerm(event.terms, requestedIds, today)) {
      throw new AppException(HttpStatus.CONFLICT, "TERM_ENDED")
    }
    const participant = {
      firstName: input.firstName,
      lastName: input.lastName,
      birthDate: input.birthDate,
      termIds: requestedIds,
    }
    const email = input.email.trim().toLowerCase()
    const saved = await this.eventLocks.run(event.id, async () => {
      await this.repository.assertNoDuplicate(event.id, [participant], locale)
      let mustSetPassword = false
      const submitted: ApplicationToSave = {
        ...participant,
        pronouns: normalizePronouns(input.pronouns),
        gender: input.gender,
        ...normalizeAccommodation(input.individualAccommodation, input.accommodationRequest),
        email,
        phone: phone ?? undefined,
        locale,
        userId: async () => {
          // Called only after capacity and duplicate validation under the database lock.
          const account = await this.accounts.ensureAccount({
            email,
            name: `${input.firstName} ${input.lastName}`,
          })
          mustSetPassword = account.mustSetPassword
          return account.userId
        },
        consentAt: new Date(),
        accessToken: generateToken(),
      }
      const saved = await this.repository.saveEvaluated(
        event,
        [submitted],
        (snapshot) => {
          const result = evaluateManualSubmission(
            input.terms.map(({ termId, status }) => ({
              termId,
              status,
              priceCzk: prices.get(termId) as number,
            })),
            input.gender,
            snapshot,
          )
          if (result.overCapacity.length > 0 && input.confirmOverCapacity !== true) {
            throw new AppException(HttpStatus.CONFLICT, "CAPACITY_EXCEEDED")
          }
          return [result.terms]
        },
        (stored, bankAccount, payment) => ({
          template: "SUBMISSION_CONFIRMATION",
          data: buildSubmissionConfirmation({
            event: withCurrentPayment(event, bankAccount, payment),
            email,
            locale,
            mustSetPassword,
            submitted: [submitted],
            saved: stored,
          }),
        }),
        { organizerId: user.id },
      )
      return saved[0]
    })
    this.emailQueue.kick()
    return saved
  }

  /**
   * Stores one application per participant and evaluates every selected term
   * (US-27). The application is saved even when the term is full — then the
   * participant is waitlisted in it.
   */
  async submit(
    publicToken: string,
    input: SubmitApplicationInput,
    locale: Locale,
  ): Promise<SavedApplication[]> {
    await this.registration.launchDue({ publicToken })
    const event = requireAcceptingApplications(
      await this.repository.findEventForSubmission(publicToken),
    )

    const priceByTerm = new Map(event.terms.map((term) => [term.id, term.priceCzk]))
    for (const participant of input.participants) {
      const knownTerms = participant.termIds.every((termId) => priceByTerm.has(termId))
      if (!knownTerms || !isValidBirthDate(participant.birthDate)) {
        throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
      }
    }

    const selectedTermIds = new Set(
      input.participants.flatMap((participant) => participant.termIds),
    )
    const email = input.email.trim().toLowerCase()
    // One submission per event at a time: the duplicate check and the account
    // creation below are outside the event lock of `saveEvaluated`, so without
    // this two identical requests with new e-mails would both create an account
    // before one of them is rejected (US-23). Single backend instance only —
    // the check under the event lock stays as the guard for the data itself.
    const saved = await this.eventLocks.run(event.id, async () => {
      // Before the account is created: a rejected duplicate must leave nothing behind.
      await this.repository.assertNoDuplicate(event.id, input.participants, locale)

      const today = todayInPrague(new Date())
      if (
        event.terms.some(
          (term) =>
            selectedTermIds.has(term.id) &&
            !termAcceptsSelection(
              { startsOn: new Date(term.startsOn), endsOn: new Date(term.endsOn) },
              today,
              false,
            ),
        )
      ) {
        throw new AppException(HttpStatus.CONFLICT, "TERM_STARTED")
      }

      // Account queries use a separate connection, so resolve them before the evaluation transaction.
      const first = input.participants[0]
      const account = await this.accounts.ensureAccount({
        email: input.email,
        name: `${first.firstName} ${first.lastName}`,
      })

      const consentAt = new Date()
      const applications: NewApplication[] = input.participants.map((participant) => ({
        ...participant,
        pronouns: normalizePronouns(participant.pronouns),
        ...normalizeAccommodation(
          participant.individualAccommodation,
          participant.accommodationRequest,
        ),
        email,
        locale,
        userId: account.userId,
        consentAt,
        accessToken: generateToken(),
      }))

      return this.unitOfWork.forEvent(event.id, async (transaction) => {
        // A room or term may have disappeared while the participant account was being resolved.
        const current = requireAcceptingApplications(
          await this.repository.findSubmissionUnderLock(transaction, event.id, publicToken),
        )
        return this.repository.saveEvaluated(
          current,
          applications,
          (snapshot, mode) =>
            evaluateSubmission(
              applications.map((application) => ({
                gender: application.gender,
                terms: application.termIds.map((termId) => ({
                  termId,
                  priceCzk: priceByTerm.get(termId) as number,
                })),
              })),
              snapshot,
              mode,
            ),
          (stored, bankAccount, payment) => ({
            template: "SUBMISSION_CONFIRMATION",
            data: buildSubmissionConfirmation({
              event: withCurrentPayment(event, bankAccount, payment),
              email,
              locale,
              mustSetPassword: account.mustSetPassword,
              submitted: applications,
              saved: stored,
            }),
          }),
          { transaction },
        )
      })
    })

    this.emailQueue.kick()
    return saved
  }
}
