import { Locale } from "@/core/email/locale"
import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import {
  NewApplication,
  SavedApplication,
  SubmissionEvent,
} from "@/modules/applications/domain/application-submission"
import { findDuplicate } from "@/modules/applications/domain/duplicate-application"
import { EvaluatedTerm } from "@/modules/applications/domain/evaluation"
import { EvaluationMode } from "@/modules/applications/domain/evaluation-mode"
import type {
  FixedPaymentDate,
  PaymentPeriod,
} from "@/modules/applications/domain/payment-deadline"
import { OccupancySnapshot } from "@/modules/applications/domain/submission"
import { termLabel } from "@/modules/applications/domain/term-label"
import { termAcceptsSelection } from "@/modules/applications/domain/term-selection-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  FIXED_PAYMENT_DATE_SELECT,
  PAYMENT_PERIOD_SELECT,
  toPaymentPeriod,
} from "@/modules/applications/repositories/payment-period.select"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { QueuedEmail, queuedEmailJob } from "@/modules/participants/domain/queued-email"
import { AppException } from "@/shared/errors/app.exception"
import { isoDate } from "@/shared/utils/iso-date"
import { HttpStatus, Injectable } from "@nestjs/common"

/** What the duplicate check needs of a participant. */
type SubmittedPerson = {
  firstName: string
  lastName: string
  birthDate: string
  termIds: string[]
}

/**
 * Decides the status of every term of every application from what the lock protects, including
 * the evaluation mode: it can change until the first application is stored (D-083), so it is
 * read under the event lock, not taken from the event loaded before.
 */
export type Evaluate = (
  snapshot: OccupancySnapshot,
  evaluationMode: EvaluationMode,
) => EvaluatedTerm[][]

/** Account creation can be deferred until validation under the event lock succeeds. */
export type ApplicationToSave = Omit<NewApplication, "userId"> & {
  userId: string | (() => Promise<string>)
}

/** What the payment deadline of a confirmation is computed from, as it is when the lock is held. */
export type PaymentSettings = {
  paymentPeriod: PaymentPeriod
  fixedPaymentDates: Map<string, FixedPaymentDate>
}

@Injectable()
export class ApplicationsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailJobs: PrismaEmailJobRepository,
  ) {}

  async findEventForSubmission(publicToken: string): Promise<SubmissionEvent | null> {
    return this.findEvent({ publicToken, registrationLaunchedAt: { not: null } })
  }

  async findSubmissionUnderLock(
    tx: Transaction,
    eventId: string,
    publicToken: string,
  ): Promise<SubmissionEvent | null> {
    return this.findEvent(
      { id: eventId, publicToken, registrationLaunchedAt: { not: null } },
      prismaTransaction(tx),
    )
  }

  async findEventForOrganizer(
    eventId: string,
    organizationId: string,
  ): Promise<SubmissionEvent | null> {
    return this.findEvent({ id: eventId, organizationId })
  }

  private async findEvent(
    where: Prisma.EventWhereUniqueInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<SubmissionEvent | null> {
    const event = await client.event.findUnique({
      where,
      include: {
        organization: { select: { name: true, bankAccount: true } },
        paymentPeriodChanges: PAYMENT_PERIOD_SELECT.paymentPeriodChanges,
        terms: {
          where: { cancelledAt: null },
          orderBy: [{ startsOn: "asc" }, { endsOn: "asc" }, { id: "asc" }],
          include: {
            _count: { select: { rooms: true } },
            paymentDateChanges: FIXED_PAYMENT_DATE_SELECT.paymentDateChanges,
          },
        },
      },
    })
    if (!event) return null
    return {
      id: event.id,
      organizationId: event.organizationId,
      organizationName: event.organization.name,
      name: event.name,
      bankAccount: event.paymentsEnabled ? event.organization.bankAccount : null,
      evaluationMode: event.evaluationMode,
      termsWithoutRooms: event.terms.filter((term) => term._count.rooms === 0).length,
      evaluationModePending: event.evaluationModePending,
      registrationPaused: event.registrationPausedAt !== null,
      paymentPeriod: toPaymentPeriod(event),
      terms: event.terms.map((term) => ({
        id: term.id,
        name: term.name,
        startsOn: isoDate(term.startsOn),
        endsOn: isoDate(term.endsOn),
        number: term.number,
        priceCzk: term.priceCzk,
        fixedPaymentDate: term,
      })),
    }
  }

  /** The account of the e-mail, read after the event lock so a module switched off meanwhile counts. */
  private async bankAccountUnderLock(tx: Prisma.TransactionClient, eventId: string) {
    const event = await tx.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { paymentsEnabled: true, organization: { select: { bankAccount: true } } },
    })
    return event.paymentsEnabled ? event.organization.bankAccount : null
  }

  /**
   * Stores the applications and their term statuses in one transaction
   * (docs/PROJEKT.md, "Souběh (US-27)"): lock the selected terms (ordered by
   * id, so two submissions cannot deadlock), read the occupancy, let `evaluate`
   * decide, write. A concurrent submission to the same term waits at the lock
   * and then sees these confirmations, so capacity is never exceeded. The event
   * lock is acquired first and is also used by room writes (US-99).
   *
   * Receive time is taken after the lock is won, so `submittedAt` follows the
   * order of evaluation.
   *
   * `confirmation` makes the e-mail to the applicant of what was stored; it is queued in the same
   * transaction, so a stored application never lacks it and a failed send is retried. The job
   * belongs to the first application of the submission: the required `applicationId` has no other
   * owner when one e-mail covers several.
   */
  async saveEvaluated(
    event: Pick<SubmissionEvent, "id" | "organizationId">,
    applications: ApplicationToSave[],
    evaluate: Evaluate,
    /**
     * `bankAccount` and the payment settings are read under the event lock: a change made while the
     * submission waited for it must not date the e-mail. `bankAccount` is null while the event has
     * no Platby module.
     */
    confirmation: (
      saved: SavedApplication[],
      bankAccount: string | null,
      payment: PaymentSettings,
    ) => QueuedEmail,
    { organizerId, transaction }: { organizerId?: string; transaction?: Transaction } = {},
  ): Promise<SavedApplication[]> {
    const termIds = [...new Set(applications.flatMap((application) => application.termIds))]

    const save = async (tx: Prisma.TransactionClient): Promise<SavedApplication[]> => {
      // Room mutations (US-99) and the evaluation mode change (D-083) use this same lock.
      const [locked] = await tx.$queryRaw<{ evaluationMode: EvaluationMode }[]>`
        SELECT "evaluationMode" FROM event WHERE id = ${event.id} FOR UPDATE`
      if (!locked) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
      // The terms were read before the lock; one cancelled meanwhile must not take a confirmation.
      const activeTerms = await tx.$queryRaw<{ id: string; startsOn: Date; endsOn: Date }[]>`
        SELECT id, "startsOn", "endsOn" FROM term
        WHERE id IN (${Prisma.join(termIds)}) AND "eventId" = ${event.id} AND "cancelledAt" IS NULL
        ORDER BY id FOR UPDATE`
      if (activeTerms.length !== termIds.length) {
        throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
      }

      const today = todayInPrague(new Date())
      const isOrganizer = organizerId !== undefined
      if (activeTerms.some((term) => !termAcceptsSelection(term, today, isOrganizer))) {
        throw new AppException(HttpStatus.CONFLICT, isOrganizer ? "TERM_ENDED" : "TERM_STARTED")
      }

      // The event lock above serialises submissions, so two concurrent
      // requests of the same participant cannot both pass this check.
      await this.assertNotRegistered(tx, event.id, applications, applications[0].locale)

      const [rooms, confirmed] = await Promise.all([
        tx.room.findMany({
          where: { termId: { in: termIds } },
          select: { termId: true, ...ROOM_CAPACITY_SELECT },
        }),
        tx.applicationTerm.findMany({
          where: { termId: { in: termIds }, status: "CONFIRMED" },
          select: { termId: true, application: { select: { gender: true } } },
        }),
      ])
      const confirmedGenders: OccupancySnapshot["confirmedGenders"] = {}
      for (const { termId, application } of confirmed) {
        confirmedGenders[termId] = [...(confirmedGenders[termId] ?? []), application.gender]
      }

      const roomsByTerm: OccupancySnapshot["roomsByTerm"] = {}
      for (const { termId, ...room } of rooms) {
        roomsByTerm[termId] = [...(roomsByTerm[termId] ?? []), room]
      }

      const evaluated = evaluate({ roomsByTerm, confirmedGenders }, locked.evaluationMode)

      const saved: SavedApplication[] = []
      for (const [index, application] of applications.entries()) {
        const terms = evaluated[index]
        const userId =
          typeof application.userId === "function" ? await application.userId() : application.userId
        const submittedAt = new Date()
        const row = await tx.application.create({
          data: {
            organization: { connect: { id: event.organizationId } },
            event: { connect: { id: event.id } },
            user: { connect: { id: userId } },
            accessToken: application.accessToken,
            firstName: application.firstName,
            lastName: application.lastName,
            pronouns: application.pronouns ?? null,
            birthDate: new Date(`${application.birthDate}T00:00:00Z`),
            gender: application.gender,
            email: application.email,
            phone: application.phone,
            individualAccommodation: application.individualAccommodation ?? false,
            accommodationRequest: application.accommodationRequest ?? null,
            locale: application.locale,
            consentAt: application.consentAt,
            submittedAt,
            terms: {
              create: terms.map((term) => ({
                organization: { connect: { id: event.organizationId } },
                term: { connect: { id: term.termId } },
                status: term.status,
                priceCzk: term.priceCzk,
                evaluatedAt: submittedAt,
                ...(organizerId
                  ? {
                      statusChanges: {
                        create: {
                          organization: { connect: { id: event.organizationId } },
                          fromStatus: term.status,
                          toStatus: term.status,
                          changedBy: { connect: { id: organizerId } },
                          // Payment periods use the confirmation time taken under the event lock.
                          createdAt: submittedAt,
                        },
                      },
                    }
                  : {}),
              })),
            },
          },
          select: { id: true, number: true },
        })
        saved.push({
          number: row.number,
          id: row.id,
          accessToken: application.accessToken,
          firstName: application.firstName,
          terms,
          submittedAt,
        })
      }
      await this.emailJobs.enqueue(tx, [
        queuedEmailJob(
          { organizationId: event.organizationId, eventId: event.id, applicationId: saved[0].id },
          `submission-confirmation:${saved[0].id}`,
          confirmation(
            saved,
            await this.bankAccountUnderLock(tx, event.id),
            await this.paymentSettingsUnderLock(tx, event.id, termIds),
          ),
        ),
      ])
      return saved
    }
    return transaction ? save(prismaTransaction(transaction)) : this.prisma.$transaction(save)
  }

  private async paymentSettingsUnderLock(
    tx: Prisma.TransactionClient,
    eventId: string,
    termIds: string[],
  ): Promise<PaymentSettings> {
    const current = await tx.event.findUniqueOrThrow({
      where: { id: eventId },
      select: {
        ...PAYMENT_PERIOD_SELECT,
        terms: {
          where: { id: { in: termIds } },
          select: { id: true, ...FIXED_PAYMENT_DATE_SELECT },
        },
      },
    })
    return {
      paymentPeriod: toPaymentPeriod(current),
      fixedPaymentDates: new Map(current.terms.map((term) => [term.id, term])),
    }
  }

  /**
   * Cheap check before the participant account is created (US-23), so a
   * rejected duplicate leaves no account behind. Not race-proof on its own:
   * `saveEvaluated` repeats it under the event lock.
   */
  async assertNoDuplicate(
    eventId: string,
    participants: SubmittedPerson[],
    locale: Locale,
  ): Promise<void> {
    await this.assertNotRegistered(this.prisma, eventId, participants, locale)
  }

  /** Throws 409 `APPLICATION_DUPLICATE` for a participant already on one of their terms. */
  private async assertNotRegistered(
    db: Prisma.TransactionClient,
    eventId: string,
    participants: SubmittedPerson[],
    locale: Locale,
  ): Promise<void> {
    const registered = await db.applicationTerm.findMany({
      where: {
        termId: { in: [...new Set(participants.flatMap(({ termIds }) => termIds))] },
        // A cancelled term does not block a new application of the same participant (US-28).
        status: { not: "CANCELLED" },
        application: {
          eventId,
          birthDate: {
            in: participants.map(({ birthDate }) => new Date(`${birthDate}T00:00:00Z`)),
          },
        },
      },
      select: {
        termId: true,
        application: { select: { firstName: true, lastName: true, birthDate: true } },
      },
    })
    const duplicate = findDuplicate(
      registered.map(({ termId, application }) => ({
        termId,
        firstName: application.firstName,
        lastName: application.lastName,
        birthDate: application.birthDate.toISOString().slice(0, 10),
      })),
      participants,
    )
    if (!duplicate) return

    const term = await db.term.findUniqueOrThrow({
      where: { id: duplicate.termId },
      select: { name: true, startsOn: true, endsOn: true },
    })
    throw new AppException(
      HttpStatus.CONFLICT,
      "APPLICATION_DUPLICATE",
      "Participant is already registered for this term",
      {
        participantIndex: String(duplicate.participantIndex),
        termId: duplicate.termId,
        participant: `${duplicate.participant.firstName} ${duplicate.participant.lastName}`,
        term: termLabel(term, locale),
      },
    )
  }

  /** Moves the contact e-mail of the account's applications to `email`; those already there stay as they are. */
  async updateContactEmail(userId: string, email: string): Promise<void> {
    await this.prisma.application.updateMany({
      where: { userId, email: { not: email } },
      data: { email },
    })
  }
}
