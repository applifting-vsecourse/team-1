import { Locale } from "@/core/email/locale"
import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import {
  computeAvailablePlaces,
  computeTermCapacity,
  computeTotalBeds,
  hasSharedRooms,
} from "@/modules/applications/domain/capacity"
import {
  ChangeRequest,
  sameSelection,
  termChangeApprovalPolicy,
} from "@/modules/applications/domain/change-request"
import { findDuplicate } from "@/modules/applications/domain/duplicate-application"
import {
  evaluateApplication,
  EvaluatedTerm,
  isAssignable,
} from "@/modules/applications/domain/evaluation"
import {
  AddedTermState,
  organizerChangeStatuses,
  previewTermChange,
  TermChangeImpact,
} from "@/modules/applications/domain/organizer-term-change"
import {
  previewWithdrawal,
  rejectWithdrawal,
  WithdrawalImpact,
} from "@/modules/applications/domain/organizer-withdrawal"
import {
  cancellationPaymentImpact,
  participantChangeAllowed,
  ParticipantChangeOptions,
  ParticipantTermChangeResult,
  TermChangeApplication,
  TermChangePlan,
} from "@/modules/applications/domain/participant-term-change"
import {
  computePayableAmount,
  computeTermDue,
  computeTermOwed,
  computeTermPaid,
} from "@/modules/applications/domain/pricing"
import { statusChangeEmail } from "@/modules/applications/domain/status-change-email"
import {
  ApplicationListDecisionSnapshot,
  changeEmailKind,
  StatusChangeSnapshot,
} from "@/modules/applications/domain/status-transition"
import { skippedSubstitutes } from "@/modules/applications/domain/substitute-skips"
import { FreedBed } from "@/modules/applications/domain/substitutes"
import {
  TermCancellation,
  TermCancellationState,
} from "@/modules/applications/domain/term-cancellation"
import { formatTermDates, termLabel } from "@/modules/applications/domain/term-label"
import { termAcceptsSelection } from "@/modules/applications/domain/term-selection-window"
import {
  ExpiredWaitlistEntry,
  StatusChangeCommand,
  StatusChangeResult,
  SubstituteRecord,
  TermStatusDetail,
} from "@/modules/applications/domain/term-status"
import { termStatusSummary } from "@/modules/applications/domain/term-status-summary"
import {
  bedGroup,
  WaitlistCandidate,
  waitlistKey,
  waitlistPositions,
} from "@/modules/applications/domain/waitlist"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import {
  SubstitutesRepository,
  SubstituteTermState,
} from "@/modules/applications/repositories/substitutes.repository"
import { buildNotification, isoDay } from "@/modules/notifications/domain/notification"
import { NotificationsRepository } from "@/modules/notifications/repositories/notifications.repository"
import { ROOM_WISHES_STATUSES } from "@/modules/participants/domain/arrangement-rules"
import { resolveChangeEmailLocale } from "@/modules/participants/domain/change-email-locale"
import { queuedEmailJob } from "@/modules/participants/domain/queued-email"
import { ApplicationChange } from "@/modules/participants/domain/submission-confirmation"
import { Gender } from "@/shared/domain/gender"
import { AppException } from "@/shared/errors/app.exception"
import { releaseAssignments } from "@/shared/room-assignments/release-assignments"
import { HttpStatus, Injectable } from "@nestjs/common"

/** What has to go when an organizer restores a cancelled term: its kept amount (D-392). */
export type ReleaseRestoredTerm = (termId: string, within: Transaction) => Promise<void>

type ChangeTermsInput = {
  where: Prisma.ApplicationWhereInput
  selectedIds: string[]
  approvedRequest?: { id: string; reviewerId: string }
  organizer?: {
    actorId: string
    isOverCapacityConfirmed: boolean
    addOnly?: boolean
    withdrawnIds?: string[]
    /** Runs before a cancelled term is restored, in the transaction of the change. */
    beforeRestore?: ReleaseRestoredTerm
    /** Runs under the event lock before anything is written; throws to abort the withdrawal. */
    beforeWrite?: () => Promise<void>
  }
  /** Required: a change that frees a bed hands it to the next substitute (D-108). */
  fillFreedBeds: FillFreedBeds
}

/** What a change of terms leaves behind: the e-mail and the confirmed beds it gave up (US-31). */
export type TermsChange = ApplicationChange &
  ParticipantTermChangeResult & { freedBeds: FreedBed[] }

type SavedTermChange = ParticipantTermChangeResult & {
  email: ApplicationChange
  freedBeds: FreedBed[]
}

/** Reads and writes on the transaction that has just freed a bed, still under its event lock. */
export type FreedBedsTransaction = {
  findTermState(termId: string): Promise<SubstituteTermState | null>
  changeStatus(
    command: StatusChangeCommand,
    decide: (snapshot: StatusChangeSnapshot) => void,
  ): Promise<StatusChangeResult | null>
}

/**
 * Fills the confirmed beds a change gave up, in the transaction of that change (US-31): the bed is
 * never visible as free to a submission waiting for the event lock (D-108).
 */
export type FillFreedBeds = (beds: FreedBed[], within: FreedBedsTransaction) => Promise<void>

const recordInclude = {
  changedBy: { select: { name: true } },
  applicationTerm: {
    select: {
      termId: true,
      status: true,
      term: { select: { roomMode: true } },
      application: { select: { id: true, firstName: true, lastName: true, gender: true } },
    },
  },
  skips: {
    orderBy: { createdAt: "asc" },
    select: {
      skippedApplicationTerm: {
        select: {
          status: true,
          application: { select: { id: true, firstName: true, lastName: true } },
        },
      },
    },
  },
} as const satisfies Prisma.ApplicationTermStatusChangeInclude

type RecordRow = Prisma.ApplicationTermStatusChangeGetPayload<{ include: typeof recordInclude }>

const fullName = (person: { firstName: string; lastName: string }): string =>
  `${person.firstName} ${person.lastName}`

function toRecord(row: RecordRow): SubstituteRecord {
  const { application, term, termId, status } = row.applicationTerm
  return {
    id: row.id,
    termId,
    group: bedGroup(term.roomMode, application.gender),
    confirmed: { applicationId: application.id, name: fullName(application), status },
    skipped: row.skips.map(
      ({ skippedApplicationTerm: { application: skipped, status: skippedStatus } }) => ({
        applicationId: skipped.id,
        name: fullName(skipped),
        status: skippedStatus,
      }),
    ),
    changedByName: row.changedBy?.name ?? null,
    changedAt: row.createdAt,
  }
}

@Injectable()
export class TermStatusRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsRepository,
    private readonly emailJobs: PrismaEmailJobRepository,
    private readonly substitutes: SubstitutesRepository,
  ) {}

  private freedBedsTransaction(tx: Prisma.TransactionClient): FreedBedsTransaction {
    return {
      findTermState: (termId) => this.substitutes.findTermStateById(termId, tx),
      changeStatus: (command, decide) => this.changeStatus(command, decide, { tx }),
    }
  }

  /** The terms the owner can choose, and the current approval boundary (US-113). */
  participantChangeOptions(
    userId: string,
    applicationId: string,
  ): Promise<ParticipantChangeOptions | null> {
    return this.changeOptions({ id: applicationId, userId }, false)
  }

  /** The same options for an organizer's change (US-33); `canChangeImmediately` is not theirs to ask. */
  organizerChangeOptions(
    organizationId: string,
    applicationId: string,
  ): Promise<ParticipantChangeOptions | null> {
    return this.changeOptions({ id: applicationId, organizationId }, true)
  }

  private async changeOptions(
    where: Prisma.ApplicationWhereInput,
    /** An organizer may put the application back into a term it was cancelled in (US-33). */
    isOrganizer: boolean,
  ): Promise<ParticipantChangeOptions | null> {
    const application = await this.prisma.application.findFirst({
      where,
      select: {
        gender: true,
        event: {
          select: {
            cancellationStartsOn: true,
            evaluationMode: true,
            terms: {
              where: { cancelledAt: null },
              orderBy: [{ startsOn: "asc" }, { id: "asc" }],
              select: {
                id: true,
                name: true,
                startsOn: true,
                endsOn: true,
                priceCzk: true,
                rooms: {
                  select: ROOM_CAPACITY_SELECT,
                },
                applicationTerms: {
                  where: { status: "CONFIRMED" },
                  select: { application: { select: { gender: true } } },
                },
                _count: { select: { rooms: true } },
              },
            },
          },
        },
        terms: {
          select: {
            termId: true,
            status: true,
            priceCzk: true,
            payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
          },
        },
      },
    })
    if (!application) return null
    const active = new Set(
      application.terms.filter((row) => row.status !== "CANCELLED").map((row) => row.termId),
    )
    const cancelled = new Set(
      application.terms.filter((row) => row.status === "CANCELLED").map((row) => row.termId),
    )
    const currentByTerm = new Map(application.terms.map((row) => [row.termId, row]))
    const now = new Date()
    const today = todayInPrague(now)
    const canChangeImmediately = participantChangeAllowed(
      application.event.cancellationStartsOn,
      now,
    )
    const termsToEvaluate = application.event.terms.map((term) => ({
      termId: term.id,
      priceCzk: term.priceCzk,
      freePlaces: computeAvailablePlaces(
        term.rooms,
        term.applicationTerms.map((row) => row.application.gender),
      ),
    }))
    const policy = termChangeApprovalPolicy(
      application.event.evaluationMode,
      isOrganizer || !canChangeImmediately,
      application.gender,
      termsToEvaluate,
    )
    const evaluated = evaluateApplication(
      application.gender,
      termsToEvaluate,
      policy.evaluationMode,
    )
    const evaluationByTerm = new Map(evaluated.map((term) => [term.termId, term]))
    return {
      canChangeImmediately,
      terms: application.event.terms
        .filter(
          (term) =>
            (isOrganizer || !cancelled.has(term.id)) &&
            (active.has(term.id) ||
              (term._count.rooms > 0 && termAcceptsSelection(term, today, isOrganizer))),
        )
        .map((term) => {
          const current = currentByTerm.get(term.id)
          const evaluation = evaluationByTerm.get(term.id)!
          const restored = isOrganizer && current?.status === "CANCELLED" ? current : null
          return {
            id: term.id,
            name: term.name,
            startsOn: term.startsOn.toISOString().slice(0, 10),
            endsOn: term.endsOn.toISOString().slice(0, 10),
            priceCzk: restored?.priceCzk ?? term.priceCzk,
            owedAfterChangeCzk: restored
              ? computePayableAmount([
                  computeTermOwed(
                    { status: "CONFIRMED", priceCzk: restored.priceCzk },
                    restored.payments,
                  ),
                ])
              : computeTermDue(evaluation),
            ...(!isOrganizer && canChangeImmediately && !active.has(term.id)
              ? { statusAfterChange: evaluation.status }
              : {}),
            ...cancellationPaymentImpact(
              current?.payments ?? [],
              current ?? { status: "CANCELLED", priceCzk: 0 },
            ),
            selected: active.has(term.id),
            canReplace: termAcceptsSelection(term, today, isOrganizer),
          }
        }),
    }
  }

  async findParticipantEvent(userId: string, applicationId: string): Promise<string | null> {
    const application = await this.prisma.application.findFirst({
      where: { id: applicationId, userId },
      select: { eventId: true },
    })
    return application?.eventId ?? null
  }

  findParticipantApplication(
    tx: Transaction,
    userId: string,
    applicationId: string,
    eventId: string,
  ): Promise<TermChangeApplication | null> {
    return this.loadApplication(prismaTransaction(tx), { id: applicationId, eventId, userId })
  }

  prepareParticipantChange(
    tx: Transaction,
    application: TermChangeApplication,
    selectedIds: string[],
  ): Promise<TermChangePlan | null> {
    return this.prepareTermChange(prismaTransaction(tx), application, selectedIds)
  }

  async saveParticipantChange(
    tx: Transaction,
    application: TermChangeApplication,
    plan: TermChangePlan,
    fillFreedBeds: FillFreedBeds,
  ): Promise<TermsChange> {
    const { email, ...details } = await this.saveTermChange(
      prismaTransaction(tx),
      application,
      plan,
      fillFreedBeds,
    )
    return { ...email, ...details }
  }

  async applyApprovedTermChange(
    tx: Transaction,
    organizationId: string,
    request: Pick<
      ChangeRequest,
      "id" | "eventId" | "applicantId" | "applicationId" | "requestedTermIds"
    >,
    reviewerId: string,
    fillFreedBeds: FillFreedBeds,
  ): Promise<ApplicationChange | undefined> {
    const result = await this.writeTermChange(
      {
        where: {
          id: request.applicationId,
          userId: request.applicantId,
          eventId: request.eventId,
          organizationId,
        },
        selectedIds: request.requestedTermIds,
        approvedRequest: { id: request.id, reviewerId },
        fillFreedBeds,
      },
      tx,
    )
    return result?.email
  }

  /**
   * What an organizer's change of terms would do (US-33): money per term and the free beds of the
   * terms to be added. Read-only; the write recomputes the same under the event lock. Null: not
   * the organization's application.
   */
  async previewTermChange(
    organizationId: string,
    applicationId: string,
    requestedIds: string[],
    addOnly: boolean,
  ): Promise<TermChangeImpact | null> {
    const application = await this.prisma.application.findFirst({
      where: { id: applicationId, organizationId },
      select: { gender: true, eventId: true },
    })
    if (!application) return null
    const current = await this.prisma.applicationTerm.findMany({
      where: { applicationId, organizationId },
      include: { payments: { where: { cancelledAt: null }, select: { amountCzk: true } } },
    })
    const active = current.filter((row) => row.status !== "CANCELLED")
    const selectedIds = addOnly
      ? [...new Set([...active.map((row) => row.termId), ...requestedIds])]
      : requestedIds
    const selected = new Set(selectedIds)
    if (active.some((row) => row.status === "ARCHIVED" && !selected.has(row.termId))) {
      throw new AppException(HttpStatus.CONFLICT, "INVALID_STATUS_TRANSITION")
    }
    const activeIds = new Set(active.map((row) => row.termId))
    const addedIds = selectedIds.filter((id) => !activeIds.has(id))
    const offered = await this.prisma.term.findMany({
      where: {
        id: { in: addedIds },
        eventId: application.eventId,
        organizationId,
        cancelledAt: null,
      },
      select: {
        id: true,
        startsOn: true,
        endsOn: true,
        priceCzk: true,
        rooms: { select: ROOM_CAPACITY_SELECT },
      },
    })
    if (offered.length !== addedIds.length || offered.some((term) => term.rooms.length === 0)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    const today = todayInPrague(new Date())
    if (offered.some((term) => !termAcceptsSelection(term, today, true))) {
      throw new AppException(HttpStatus.CONFLICT, "TERM_ENDED")
    }
    const confirmed = await this.prisma.applicationTerm.findMany({
      where: { organizationId, termId: { in: addedIds }, status: "CONFIRMED" },
      select: { termId: true, application: { select: { gender: true } } },
    })
    const added: AddedTermState[] = offered.map((term) => {
      const genders = confirmed
        .filter((row) => row.termId === term.id)
        .map((row) => row.application.gender)
      const previous = current.find((row) => row.termId === term.id)
      return {
        termId: term.id,
        priceCzk: previous?.priceCzk ?? term.priceCzk,
        // Payments of a cancelled row come back with it when the organizer reactivates it.
        paidCzk: (previous?.payments ?? []).reduce((sum, payment) => sum + payment.amountCzk, 0),
        freePlaces: computeAvailablePlaces(term.rooms, genders),
        genderCapacity: hasSharedRooms(term.rooms)
          ? computeTotalBeds(term.rooms)
          : computeTermCapacity(term.rooms)[application.gender],
      }
    })
    return previewTermChange({
      gender: application.gender,
      current: active.map((row) => ({
        termId: row.termId,
        status: row.status,
        priceCzk: row.priceCzk,
        paidCzk: row.payments.reduce((sum, payment) => sum + payment.amountCzk, 0),
      })),
      selectedIds,
      added,
    })
  }

  /**
   * The same change made by an organizer (US-33): same lock, diff, duplicate check, log and
   * e-mail as the participant's. It needs no approval by the cancellation start and may confirm
   * a term over its capacity when `isOverCapacityConfirmed`. Undefined: not the organization's.
   */
  changeTermsByOrganizer(
    organizationId: string,
    applicationId: string,
    selectedIds: string[],
    actorId: string,
    isOverCapacityConfirmed: boolean,
    addOnly: boolean,
    fillFreedBeds: FillFreedBeds,
    beforeRestore: ReleaseRestoredTerm,
  ): Promise<TermsChange | null | undefined> {
    return this.changeTerms({
      where: { id: applicationId, organizationId },
      selectedIds,
      organizer: { actorId, isOverCapacityConfirmed, addOnly, beforeRestore },
      fillFreedBeds,
    })
  }

  /**
   * An organizer withdraws the participant from terms (US-32): the same transaction as the term
   * change, with the terms to leave named instead of the ones to stay in. Undefined: not the
   * organization's application.
   */
  withdrawTermsByOrganizer(
    organizationId: string,
    applicationId: string,
    withdrawnIds: string[],
    actorId: string,
    beforeWrite: (() => Promise<void>) | undefined,
    fillFreedBeds: FillFreedBeds,
  ): Promise<TermsChange | null | undefined> {
    return this.changeTerms({
      where: { id: applicationId, organizationId },
      selectedIds: [],
      organizer: { actorId, isOverCapacityConfirmed: false, withdrawnIds, beforeWrite },
      fillFreedBeds,
    })
  }

  /**
   * What a withdrawal would do to the money per term (US-32). Read-only; the write cancels the same
   * terms under the event lock. Null: not the organization's application.
   */
  async previewWithdrawal(
    organizationId: string,
    applicationId: string,
    withdrawnIds: string[],
  ): Promise<{ impact: WithdrawalImpact; gender: Gender } | null> {
    const application = await this.prisma.application.findFirst({
      where: { id: applicationId, organizationId },
      select: { id: true, gender: true },
    })
    if (!application) return null
    const current = await this.prisma.applicationTerm.findMany({
      where: { applicationId, organizationId, status: { notIn: ["CANCELLED", "ARCHIVED"] } },
      include: { payments: { where: { cancelledAt: null }, select: { amountCzk: true } } },
    })
    const rejection = rejectWithdrawal(
      current.map((row) => row.termId),
      withdrawnIds,
    )
    if (rejection === "NOTHING_SELECTED") {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    if (rejection) throw new AppException(HttpStatus.CONFLICT, "INVALID_STATUS_TRANSITION")
    const impact = previewWithdrawal({
      current: current.map((row) => ({
        termId: row.termId,
        status: row.status,
        priceCzk: row.priceCzk,
        paidCzk: row.payments.reduce((sum, payment) => sum + payment.amountCzk, 0),
      })),
      withdrawnIds,
    })
    return { impact, gender: application.gender }
  }

  private async changeTerms(input: ChangeTermsInput): Promise<TermsChange | null | undefined> {
    const result = await this.writeTermChange(input)
    if (!result) return result
    const { email, ...details } = result
    return { ...email, ...details }
  }

  private async writeTermChange(
    { where, selectedIds, approvedRequest, organizer, fillFreedBeds }: ChangeTermsInput,
    transaction?: Transaction,
  ): Promise<SavedTermChange | null | undefined> {
    const apply = async (
      tx: Prisma.TransactionClient,
    ): Promise<SavedTermChange | null | undefined> => {
      const application = await this.loadApplication(tx, where)
      if (!application) return undefined
      const plan = await this.prepareTermChange(
        tx,
        application,
        selectedIds,
        organizer,
        approvedRequest,
      )
      if (!plan) return null
      return this.saveTermChange(tx, application, plan, fillFreedBeds, organizer, approvedRequest)
    }

    if (transaction) return apply(prismaTransaction(transaction))
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.application.findFirst({
        where,
        select: { eventId: true },
      })
      if (!target) return undefined
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${target.eventId} FOR UPDATE`
      return apply(tx)
    })
  }

  private async loadApplication(
    tx: Prisma.TransactionClient,
    where: Prisma.ApplicationWhereInput,
  ): Promise<TermChangeApplication | null> {
    // An edit of the participant's identity can commit while we wait for the event lock.
    const application = await tx.application.findFirst({
      where,
      select: {
        id: true,
        organizationId: true,
        eventId: true,
        userId: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        gender: true,
        email: true,
        locale: true,
        number: true,
        accessToken: true,
        event: {
          select: {
            name: true,
            cancellationStartsOn: true,
            evaluationMode: true,
            paymentsEnabled: true,
            organization: { select: { name: true, bankAccount: true } },
          },
        },
      },
    })
    if (!application) return null
    const terms = await tx.applicationTerm.findMany({
      where: { applicationId: application.id, organizationId: application.organizationId },
      select: {
        id: true,
        termId: true,
        status: true,
        term: { select: { startsOn: true, endsOn: true } },
        payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
      },
    })
    return { ...application, terms }
  }

  private async prepareTermChange(
    tx: Prisma.TransactionClient,
    application: TermChangeApplication,
    selectedIds: string[],
    organizer?: ChangeTermsInput["organizer"],
    approvedRequest?: ChangeTermsInput["approvedRequest"],
  ): Promise<TermChangePlan | null> {
    const { id: applicationId, terms: current, event } = application
    const active = current.filter((row) => row.status !== "CANCELLED")
    const activeIds = new Set(active.map((row) => row.termId))
    if (approvedRequest) {
      const request = await tx.changeRequest.findFirst({
        where: {
          id: approvedRequest.id,
          applicationId,
          organizationId: application.organizationId,
          status: "PENDING",
        },
      })
      if (!request) throw new AppException(HttpStatus.CONFLICT, "CHANGE_REQUEST_NOT_PENDING")
      if (
        !sameSelection(request.currentTermIds, [...activeIds]) ||
        !sameSelection(request.requestedTermIds, selectedIds)
      ) {
        throw new AppException(HttpStatus.CONFLICT, "CHANGE_REQUEST_STALE")
      }
    }
    if (organizer?.withdrawnIds) {
      const rejection = rejectWithdrawal([...activeIds], organizer.withdrawnIds)
      if (rejection === "NOTHING_SELECTED") {
        throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
      }
      if (rejection) throw new AppException(HttpStatus.CONFLICT, "INVALID_STATUS_TRANSITION")
      await organizer.beforeWrite?.()
    }
    const keptIds = organizer?.withdrawnIds
      ? active.map((row) => row.termId).filter((id) => !organizer.withdrawnIds?.includes(id))
      : organizer?.addOnly
        ? [...new Set([...activeIds, ...selectedIds])]
        : selectedIds
    const desired = new Set(keptIds)
    const removed = active.filter((row) => !desired.has(row.termId))
    if (removed.some((row) => row.status === "ARCHIVED")) {
      throw new AppException(HttpStatus.CONFLICT, "INVALID_STATUS_TRANSITION")
    }
    const addedIds = keptIds.filter((id) => !activeIds.has(id))
    if (removed.length === 0 && addedIds.length === 0) return null

    const offered = await tx.term.findMany({
      where: {
        id: { in: addedIds },
        eventId: application.eventId,
        organizationId: application.organizationId,
        cancelledAt: null,
      },
      select: {
        id: true,
        name: true,
        startsOn: true,
        endsOn: true,
        number: true,
        priceCzk: true,
        _count: { select: { rooms: true } },
      },
    })
    // The organizer may reactivate a term the application was cancelled in; nobody else may.
    if (
      offered.length !== addedIds.length ||
      offered.some((term) => term._count.rooms === 0) ||
      (!organizer && addedIds.some((id) => current.some((row) => row.termId === id)))
    ) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }

    const today = todayInPrague(new Date())
    const usesOrganizerDeadline = organizer !== undefined || approvedRequest !== undefined
    const replacesStartedTerm =
      !usesOrganizerDeadline &&
      addedIds.length > 0 &&
      removed.some(({ term }) => !termAcceptsSelection(term, today, false))
    if (
      replacesStartedTerm ||
      offered.some((term) => !termAcceptsSelection(term, today, usesOrganizerDeadline))
    ) {
      throw new AppException(
        HttpStatus.CONFLICT,
        usesOrganizerDeadline ? "TERM_ENDED" : "TERM_STARTED",
      )
    }

    if (addedIds.length > 0) {
      const registered = await tx.applicationTerm.findMany({
        where: {
          organizationId: application.organizationId,
          termId: { in: addedIds },
          status: { not: "CANCELLED" },
          application: { eventId: application.eventId, birthDate: application.birthDate },
        },
        select: {
          termId: true,
          application: { select: { firstName: true, lastName: true, birthDate: true } },
        },
      })
      const duplicate = findDuplicate(
        registered.map(({ termId, application: person }) => ({
          termId,
          firstName: person.firstName,
          lastName: person.lastName,
          birthDate: person.birthDate.toISOString().slice(0, 10),
        })),
        [
          {
            firstName: application.firstName,
            lastName: application.lastName,
            birthDate: application.birthDate.toISOString().slice(0, 10),
            termIds: addedIds,
          },
        ],
      )
      if (duplicate) {
        const term = offered.find((row) => row.id === duplicate.termId)!
        throw new AppException(HttpStatus.CONFLICT, "APPLICATION_DUPLICATE", undefined, {
          participant: `${application.firstName} ${application.lastName}`,
          term: termLabel(term, application.locale),
        })
      }
    }

    let evaluated: EvaluatedTerm[] = []
    if (addedIds.length > 0) {
      const [rooms, confirmed] = await Promise.all([
        tx.room.findMany({
          where: { organizationId: application.organizationId, termId: { in: addedIds } },
          select: { termId: true, ...ROOM_CAPACITY_SELECT },
        }),
        tx.applicationTerm.findMany({
          where: {
            organizationId: application.organizationId,
            termId: { in: addedIds },
            status: "CONFIRMED",
          },
          select: { termId: true, application: { select: { gender: true } } },
        }),
      ])
      const termsToEvaluate = offered.map((term) => ({
        termId: term.id,
        priceCzk: term.priceCzk,
        freePlaces: computeAvailablePlaces(
          rooms.filter((room) => room.termId === term.id),
          confirmed.filter((row) => row.termId === term.id).map((row) => row.application.gender),
        ),
      }))
      if (organizer) {
        const decided = organizerChangeStatuses(
          application.gender,
          termsToEvaluate,
          organizer.isOverCapacityConfirmed,
        )
        if (!decided.ok) throw new AppException(HttpStatus.CONFLICT, "CAPACITY_EXCEEDED")
        evaluated = decided.terms
      } else {
        const policy = termChangeApprovalPolicy(
          event.evaluationMode,
          Boolean(approvedRequest),
          application.gender,
          termsToEvaluate,
        )
        if (!policy.hasCapacity) {
          throw new AppException(HttpStatus.CONFLICT, "CAPACITY_EXCEEDED")
        }
        evaluated = evaluateApplication(application.gender, termsToEvaluate, policy.evaluationMode)
      }
    }
    return { added: evaluated, removed }
  }

  private async saveTermChange(
    tx: Prisma.TransactionClient,
    application: TermChangeApplication,
    { added: evaluated, removed }: TermChangePlan,
    fillFreedBeds: FillFreedBeds,
    organizer?: ChangeTermsInput["organizer"],
    approvedRequest?: ChangeTermsInput["approvedRequest"],
  ): Promise<SavedTermChange> {
    const { id: applicationId, terms: current } = application
    const addedIds = evaluated.map((term) => term.termId)
    const addedTerms: ParticipantTermChangeResult["addedTerms"] = []
    // The organizer's addition, restoration or swap of terms: the e-mail only covers the changed terms.
    const isOrganizerChange = Boolean(organizer && !organizer.withdrawnIds)
    for (const row of removed) {
      await tx.applicationTerm.update({
        where: { id: row.id },
        data: { status: "CANCELLED", roomWishes: [], noRoomWishes: false },
      })
      await releaseAssignments(tx, { applicationTermId: row.id })
      await tx.applicationTermStatusChange.create({
        data: {
          organizationId: application.organizationId,
          applicationTermId: row.id,
          fromStatus: row.status,
          toStatus: "CANCELLED",
          changedById: organizer?.actorId ?? approvedRequest?.reviewerId ?? application.userId,
        },
      })
    }

    for (const term of evaluated) {
      if (!organizer) addedTerms.push({ termId: term.termId, owedCzk: computeTermDue(term) })
      const cancelledRow = current.find((row) => row.termId === term.termId)
      if (cancelledRow) {
        await organizer?.beforeRestore?.(term.termId, tx as unknown as Transaction)
        await tx.applicationTerm.update({
          where: { id: cancelledRow.id },
          data: organizer
            ? { status: term.status }
            : { status: term.status, priceCzk: term.priceCzk },
        })
        await tx.applicationTermStatusChange.create({
          data: {
            organizationId: application.organizationId,
            applicationTermId: cancelledRow.id,
            fromStatus: cancelledRow.status,
            toStatus: term.status,
            changedById: organizer?.actorId ?? application.userId,
          },
        })
        continue
      }
      await tx.applicationTerm.create({
        data: {
          organizationId: application.organizationId,
          applicationId,
          termId: term.termId,
          status: term.status,
          priceCzk: term.priceCzk,
        },
      })
    }

    if (approvedRequest) {
      await tx.changeRequest.update({
        where: { id: approvedRequest.id },
        data: {
          status: "APPROVED",
          reviewedById: approvedRequest.reviewerId,
          reviewedAt: new Date(),
          notificationReadAt: null,
        },
      })
    }

    const [user, first, terms] = await Promise.all([
      application.userId
        ? tx.user.findUnique({ where: { id: application.userId }, select: { locale: true } })
        : null,
      application.userId
        ? tx.application.findFirst({
            where: { userId: application.userId },
            orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
            select: { locale: true },
          })
        : null,
      tx.applicationTerm.findMany({
        where: { applicationId, organizationId: application.organizationId },
        orderBy: { term: { startsOn: "asc" } },
        include: { term: { select: { name: true, number: true, startsOn: true, endsOn: true } } },
      }),
    ])
    const locale = resolveChangeEmailLocale({
      userLocale: user?.locale ?? null,
      firstApplicationLocale: first?.locale ?? application.locale,
    })
    const oneCancelled = removed.length === 1 && addedIds.length === 0
    const changedIds = new Set([...addedIds, ...removed.map((row) => row.termId)])
    const changedTerm = oneCancelled ? terms.find((row) => row.termId === removed[0].termId) : null
    // The participant already knows about their own swap. Only a cancellation gets a notification.
    if (changedTerm && !organizer && application.userId) {
      await this.notifications.create(
        tx,
        buildNotification({
          userId: application.userId,
          applicationId,
          kind: "CANCELLED",
          params: {
            eventName: application.event.name,
            participantName: `${application.firstName} ${application.lastName}`,
            termStartsOn: isoDay(changedTerm.term.startsOn),
            termEndsOn: isoDay(changedTerm.term.endsOn),
            fromStatus: removed[0].status,
            toStatus: "CANCELLED",
          },
        }),
      )
    }
    // An organizer can withdraw several terms at once. Each one needs its own notification.
    if (organizer?.withdrawnIds && application.userId) {
      for (const row of removed) {
        const withdrawn = terms.find((candidate) => candidate.termId === row.termId)
        if (!withdrawn) continue
        await this.notifications.create(
          tx,
          buildNotification({
            userId: application.userId,
            applicationId,
            kind: "CANCELLED",
            params: {
              eventName: application.event.name,
              participantName: `${application.firstName} ${application.lastName}`,
              termStartsOn: isoDay(withdrawn.term.startsOn),
              termEndsOn: isoDay(withdrawn.term.endsOn),
              fromStatus: row.status,
              toStatus: "CANCELLED",
            },
          }),
        )
      }
    }
    const freedBeds = removed
      .filter((row) => row.status === "CONFIRMED")
      .map((row) => ({ termId: row.termId, gender: application.gender }))
    if (freedBeds.length > 0) {
      await fillFreedBeds(freedBeds, this.freedBedsTransaction(tx))
    }
    const change: ApplicationChange = {
      email: application.email,
      locale,
      eventName: application.event.name,
      organizationName: application.event.organization.name,
      bankAccount: application.event.paymentsEnabled
        ? application.event.organization.bankAccount
        : null,
      gender: application.gender,
      termName: changedTerm ? termLabel(changedTerm.term, locale) : "",
      hadPayment: oneCancelled && computeTermPaid(removed[0].payments) > 0,
      kind: oneCancelled && !organizer ? "CANCELLED" : "TERMS_CHANGED",
      isAmountChanged: evaluated.some((term) => term.status === "CONFIRMED"),
      application: {
        number: application.number,
        firstName: application.firstName,
        lastName: application.lastName,
        accessToken: application.accessToken,
        // D-104: additions and withdrawals only cover their affected terms.
        terms: terms
          .filter(
            (row) =>
              (!organizer?.withdrawnIds || organizer.withdrawnIds.includes(row.termId)) &&
              (!isOrganizerChange || changedIds.has(row.termId)),
          )
          .map((row) => ({
            name: termLabel(row.term, locale),
            dates: formatTermDates(row.term.startsOn, row.term.endsOn, locale),
            includedInChange: changedIds.has(row.termId),
            termNumber: row.term.number,
            status: row.status,
            priceCzk: row.priceCzk,
            ...(isOrganizerChange
              ? {
                  owedCzk: computeTermOwed(
                    row,
                    current.find((previous) => previous.id === row.id)?.payments ?? [],
                  ),
                }
              : {}),
          })),
      },
    }
    return { email: change, addedTerms, freedBeds }
  }

  /**
   * Records of confirmations from the waitlist in a term (US-105), newest first. Null when the
   * term is not a term of the event.
   */
  async findSubstituteRecords(
    organizationId: string,
    eventId: string,
    termId: string,
  ): Promise<SubstituteRecord[] | null> {
    const term = await this.prisma.term.findFirst({
      where: { id: termId, eventId, organizationId },
      select: { id: true },
    })
    if (!term) return null
    const rows = await this.prisma.applicationTermStatusChange.findMany({
      where: {
        organizationId,
        fromStatus: "WAITLISTED",
        toStatus: "CONFIRMED",
        applicationTerm: { termId },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: recordInclude,
    })
    return rows.map(toRecord)
  }

  async findTerms(applicationId: string, organizationId: string): Promise<TermStatusDetail[]> {
    const rows = await this.prisma.applicationTerm.findMany({
      where: { applicationId, organizationId },
      orderBy: { term: { startsOn: "asc" } },
      include: {
        application: { select: { gender: true } },
        roomAssignment: { select: { room: { select: { name: true } } } },
        term: {
          include: {
            rooms: { select: ROOM_CAPACITY_SELECT },
            applicationTerms: {
              where: { status: "CONFIRMED", organizationId },
              select: { application: { select: { gender: true } } },
            },
          },
        },
        payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
        statusChanges: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          include: { changedBy: { select: { name: true } } },
        },
      },
    })
    const waiting = await this.prisma.applicationTerm.findMany({
      where: {
        organizationId,
        termId: { in: rows.filter((row) => row.status === "WAITLISTED").map((row) => row.termId) },
        status: "WAITLISTED",
      },
      select: {
        termId: true,
        status: true,
        term: { select: { roomMode: true } },
        application: { select: { id: true, gender: true, submittedAt: true, number: true } },
      },
    })
    // US-364: use the same queue calculation as the Applications tab, with every candidate.
    const positions = waitlistPositions(
      waiting.map(({ application, term, ...row }) => ({
        ...row,
        applicationId: application.id,
        roomMode: term.roomMode,
        gender: application.gender,
        submittedAt: application.submittedAt,
        number: application.number,
      })),
    )
    const records = await this.prisma.applicationTermStatusChange.findMany({
      where: {
        organizationId,
        fromStatus: "WAITLISTED",
        toStatus: "CONFIRMED",
        OR: [
          { applicationTerm: { applicationId } },
          { skips: { some: { skippedApplicationTerm: { applicationId } } } },
        ],
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: recordInclude,
    })
    return rows.map((row) => ({
      termId: row.termId,
      roomName: row.roomAssignment?.room.name ?? null,
      name: row.term.name,
      startsOn: row.term.startsOn,
      endsOn: row.term.endsOn,
      status: row.status,
      priceCzk: row.priceCzk,
      ...termStatusSummary(
        row,
        row.payments,
        row.term.rooms,
        row.term.applicationTerms.map((term) => term.application.gender),
        row.application.gender,
      ),
      waitlistPosition:
        row.status === "WAITLISTED"
          ? (positions.get(waitlistKey(applicationId, row.termId)) ?? null)
          : null,
      history: row.statusChanges.map((change) => ({
        id: change.id,
        kind:
          change.fromStatus === change.toStatus && change.changedById !== null
            ? "CREATED_BY_ORGANIZER"
            : "STATUS_CHANGED",
        fromStatus: change.fromStatus,
        toStatus: change.toStatus,
        changedByName: change.changedBy?.name ?? null,
        changedAt: change.createdAt,
      })),
      substituteRecords: records.map(toRecord).filter((record) => record.termId === row.termId),
    }))
  }

  /**
   * Applications on the waitlist in terms that start on `today` or earlier (a date in Prague,
   * see `todayInPrague`). Terms cancelled by the organizer are left alone (US-13). Across
   * organizations on purpose: the system acts, each row carries its own organizationId.
   */
  async findWaitlistedStartedBy(today: Date): Promise<ExpiredWaitlistEntry[]> {
    const rows = await this.prisma.applicationTerm.findMany({
      where: { status: "WAITLISTED", term: { startsOn: { lte: today }, cancelledAt: null } },
      select: { organizationId: true, applicationId: true, termId: true },
      orderBy: { id: "asc" },
    })
    return rows
  }

  changeStatusInTransaction(
    tx: Transaction,
    command: StatusChangeCommand,
    decide: (snapshot: ApplicationListDecisionSnapshot) => void,
  ): Promise<StatusChangeResult | null> {
    return this.changeStatus(command, decide, { tx: prismaTransaction(tx) })
  }

  /**
   * The one place that writes a status change and its system log entry, in one
   * transaction. Locks the event like the submission does (docs/PROJEKT.md,
   * "Souběh"), reads what the decision needs and hands it to `decide`, which
   * throws to reject; so the capacity check and the write cannot race a
   * submission for the last bed. Returns null when the application or its term
   * is not there. `fillFreedBeds` fills the bed a confirmed application gives up in
   * the same transaction (US-31, D-108); `tx` joins the transaction that freed it.
   */
  async changeStatus(
    command: StatusChangeCommand,
    decide: (snapshot: ApplicationListDecisionSnapshot) => void,
    options: {
      fillFreedBeds?: FillFreedBeds
      tx?: Prisma.TransactionClient
    } = {},
  ): Promise<StatusChangeResult | null> {
    const run = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> =>
      options.tx ? work(options.tx) : this.prisma.$transaction(work)
    return run(async (tx) => {
      const application = await tx.application.findFirst({
        where: { id: command.applicationId, organizationId: command.organizationId },
        include: {
          event: { include: { organization: { select: { name: true, bankAccount: true } } } },
        },
      })
      if (!application) return null
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${application.eventId} FOR UPDATE`
      // Payment writes take the application lock; read debt only after their commit (D-077).
      await tx.$queryRaw`SELECT id FROM application WHERE id = ${application.id} AND "organizationId" = ${command.organizationId} FOR UPDATE`

      const current = await tx.applicationTerm.findUnique({
        where: {
          applicationId_termId: { applicationId: application.id, termId: command.termId },
        },
        include: {
          term: { select: { name: true, startsOn: true, endsOn: true, cancelledAt: true } },
          payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
        },
      })
      if (!current) return null

      const [rooms, confirmed] = await Promise.all([
        tx.room.findMany({
          where: { termId: command.termId },
          select: ROOM_CAPACITY_SELECT,
        }),
        tx.applicationTerm.findMany({
          where: {
            organizationId: command.organizationId,
            termId: command.termId,
            status: "CONFIRMED",
          },
          select: { application: { select: { gender: true } } },
        }),
      ])
      decide({
        status: current.status,
        evaluationMode: application.event.evaluationMode,
        cancelledAt: current.term.cancelledAt,
        startsOn: current.term.startsOn,
        owedCzk: computeTermOwed(current, current.payments),
        gender: application.gender,
        rooms,
        confirmedGenders: confirmed.map((row) => row.application.gender),
      })

      // US-105: who waits ahead of the one confirmed from the waitlist is read before the change
      // and stored with it, so the record cannot differ from what the decision saw.
      const skippedIds =
        current.status === "WAITLISTED" && command.to === "CONFIRMED"
          ? await this.findSkipped(tx, command.organizationId, command.termId, application.id)
          : []

      await tx.applicationTerm.update({
        where: { id: current.id },
        // Wishes live while the application takes part in the term (to evaluate, confirmed,
        // waitlisted); leaving it for good deletes them.
        data: (ROOM_WISHES_STATUSES as readonly string[]).includes(command.to)
          ? { status: command.to }
          : { status: command.to, roomWishes: [], noRoomWishes: false },
      })
      // US-35: leaving confirmed / to evaluate frees the bed the application had in a room.
      if (!isAssignable(command.to)) await releaseAssignments(tx, { applicationTermId: current.id })
      const change = await tx.applicationTermStatusChange.create({
        data: {
          organizationId: command.organizationId,
          applicationTermId: current.id,
          fromStatus: current.status,
          toStatus: command.to,
          changedById: command.actorId,
        },
      })
      if (skippedIds.length > 0) {
        await tx.applicationTermSkip.createMany({
          data: skippedIds.map((applicationTermId) => ({
            organizationId: command.organizationId,
            statusChangeId: change.id,
            skippedApplicationTermId: applicationTermId,
          })),
        })
      }

      // US-118: the same transition that gets an e-mail gets a notification, in this transaction.
      await this.notifications.create(
        tx,
        buildNotification({
          userId: application.userId,
          applicationId: application.id,
          kind: changeEmailKind(
            command.to,
            current.status,
            command.actorId === null ? "SYSTEM" : "ORGANIZER",
          ),
          params: {
            eventName: application.event.name,
            participantName: `${application.firstName} ${application.lastName}`,
            termStartsOn: isoDay(current.term.startsOn),
            termEndsOn: isoDay(current.term.endsOn),
            fromStatus: current.status,
            toStatus: command.to,
          },
        }),
      )

      // D-078: the e-mail goes in the user's preferred language, else in the language of the
      // user's first application; the term labels follow it.
      const [user, first] = application.userId
        ? await Promise.all([
            tx.user.findUnique({ where: { id: application.userId }, select: { locale: true } }),
            tx.application.findFirst({
              where: { userId: application.userId },
              orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
              select: { locale: true },
            }),
          ])
        : [null, null]
      const locale = resolveChangeEmailLocale({
        userLocale: user?.locale ?? null,
        firstApplicationLocale: first?.locale ?? application.locale,
      })

      const terms = await tx.applicationTerm.findMany({
        where: { applicationId: application.id },
        orderBy: { term: { startsOn: "asc" } },
        include: { term: { select: { name: true, number: true, startsOn: true, endsOn: true } } },
      })
      const result: StatusChangeResult = {
        from: current.status,
        to: command.to,
        email: application.email,
        locale,
        eventName: application.event.name,
        organizationName: application.event.organization.name,
        bankAccount: application.event.paymentsEnabled
          ? application.event.organization.bankAccount
          : null,
        gender: application.gender,
        termName: termLabel(current.term, locale),
        hadPayment: command.to === "CANCELLED" && computeTermPaid(current.payments) > 0,
        application: {
          number: application.number,
          firstName: application.firstName,
          lastName: application.lastName,
          accessToken: application.accessToken,
          terms: terms.map((row) => ({
            name: termLabel(row.term, locale),
            termNumber: row.term.number,
            includedInChange: row.id === current.id,
            status: row.status,
            priceCzk: row.priceCzk,
          })),
        },
      }
      if (command.isEmailQueued) {
        await this.emailJobs.enqueue(tx, [
          queuedEmailJob(
            {
              organizationId: command.organizationId,
              eventId: application.eventId,
              applicationId: application.id,
            },
            `status-change:${change.id}`,
            {
              template: "APPLICATION_CHANGE",
              data: statusChangeEmail(result, command.actorId),
              basis: { statusChangeId: change.id },
            },
          ),
        ])
      }
      // A confirmed participant giving up the bed (cancelled, put on the waitlist) frees it.
      if (options.fillFreedBeds && current.status === "CONFIRMED") {
        await options.fillFreedBeds(
          [{ termId: command.termId, gender: application.gender }],
          this.freedBedsTransaction(tx),
        )
      }
      return result
    })
  }

  /**
   * US-131: what cancelling a term decides on (`decideTermCancellation`), read inside the caller's
   * unit of work, which holds the event lock. Null when the term is not in the event.
   */
  async findTermCancellationState(
    transaction: Transaction,
    scope: { organizationId: string; eventId: string; termId: string },
  ): Promise<TermCancellationState | null> {
    const tx = prismaTransaction(transaction)
    const { organizationId, eventId, termId } = scope
    const term = await tx.term.findFirst({
      where: { id: termId, eventId, organizationId },
      include: { event: { include: { organization: { select: { name: true } } } } },
    })
    if (!term) return null
    const rows = await tx.applicationTerm.findMany({
      where: { termId, organizationId },
      include: { application: true },
      orderBy: { application: { number: "asc" } },
    })
    // D-078 reads the account's language and the language of its oldest application.
    const userIds = [
      ...new Set(
        rows.flatMap(({ application }) => (application.userId ? [application.userId] : [])),
      ),
    ]
    const [users, applicationsOfUsers] = await Promise.all([
      tx.user.findMany({ where: { id: { in: userIds } }, select: { id: true, locale: true } }),
      tx.application.findMany({
        where: { userId: { in: userIds } },
        orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
        select: { userId: true, locale: true },
      }),
    ])
    const userLocale = new Map(users.map((user) => [user.id, user.locale]))
    const firstApplicationLocale = new Map<string, Locale>()
    for (const { userId, locale } of applicationsOfUsers) {
      if (userId && !firstApplicationLocale.has(userId)) firstApplicationLocale.set(userId, locale)
    }
    return {
      organizationId,
      eventId,
      eventName: term.event.name,
      organizationName: term.event.organization.name,
      term: {
        id: term.id,
        name: term.name,
        startsOn: term.startsOn,
        endsOn: term.endsOn,
        cancelledAt: term.cancelledAt,
      },
      applications: rows.map(({ id, status, application }) => ({
        applicationTermId: id,
        status,
        applicationId: application.id,
        userId: application.userId,
        email: application.email,
        firstName: application.firstName,
        lastName: application.lastName,
        gender: application.gender,
        accessToken: application.accessToken,
        locale: application.locale,
        userLocale: application.userId ? (userLocale.get(application.userId) ?? null) : null,
        firstApplicationLocale: application.userId
          ? (firstApplicationLocale.get(application.userId) ?? null)
          : null,
      })),
    }
  }

  /** US-131: writes a cancellation decided by `decideTermCancellation`, in the caller's transaction. */
  async saveTermCancellation(
    transaction: Transaction,
    organizationId: string,
    cancellation: TermCancellation,
  ): Promise<void> {
    const tx = prismaTransaction(transaction)
    const { termId, statusChanges } = cancellation
    // Nobody sleeps in the rooms of a cancelled term.
    await releaseAssignments(tx, { termId })
    await tx.term.update({
      where: { id: termId },
      data: { cancelledAt: cancellation.cancelledAt, cancelReason: cancellation.reason },
    })
    await tx.applicationTerm.updateMany({
      where: { id: { in: statusChanges.map((change) => change.applicationTermId) } },
      // US-146: room wishes lapse together with the confirmation.
      data: { status: "CANCELLED", roomWishes: [], noRoomWishes: false },
    })
    await tx.applicationTermStatusChange.createMany({
      data: statusChanges.map((change) => ({ organizationId, ...change })),
    })
    for (const notification of cancellation.notifications) {
      await this.notifications.create(tx, notification)
    }
    await this.emailJobs.enqueue(tx, cancellation.emails)
  }

  /** Ids of the application terms skipped by confirming `applicationId` from the waitlist. */
  private async findSkipped(
    tx: Prisma.TransactionClient,
    organizationId: string,
    termId: string,
    applicationId: string,
  ): Promise<string[]> {
    const [term, waiting] = await Promise.all([
      tx.term.findUnique({ where: { id: termId }, select: { roomMode: true } }),
      tx.applicationTerm.findMany({
        where: { organizationId, termId, status: "WAITLISTED" },
        select: {
          id: true,
          application: { select: { id: true, gender: true, submittedAt: true, number: true } },
        },
      }),
    ])
    if (!term) return []
    const candidates: WaitlistCandidate[] = waiting.map(({ application }) => ({
      applicationId: application.id,
      termId,
      roomMode: term.roomMode,
      gender: application.gender,
      status: "WAITLISTED",
      submittedAt: application.submittedAt,
      number: application.number,
    }))
    const applicationTermIdOf = new Map(waiting.map((row) => [row.application.id, row.id]))
    return skippedSubstitutes({ applicationId, termId }, candidates).map((skippedApplicationId) =>
      applicationTermIdOf.get(skippedApplicationId)!,
    )
  }
}
