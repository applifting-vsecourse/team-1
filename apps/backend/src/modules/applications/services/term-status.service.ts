import { Locale } from "@/core/email/locale"
import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { TermChangeImpact } from "@/modules/applications/domain/organizer-term-change"
import { WithdrawalImpact } from "@/modules/applications/domain/organizer-withdrawal"
import {
  currentTermSelection,
  matchesTermChangePreview,
  participantChangeAllowed,
  ParticipantChangeOptions,
  ParticipantTermChange,
  ParticipantTermChangeResult,
  ParticipantTermOption,
  TermChangeApplication,
} from "@/modules/applications/domain/participant-term-change"
import {
  applicationDecisionEmail,
  statusChangeEmail,
} from "@/modules/applications/domain/status-change-email"
import {
  rejectApplicationListDecision,
  rejectStatusChange,
  StatusChangeSnapshot,
} from "@/modules/applications/domain/status-transition"
import {
  FreedBed,
  substituteAfterWithdrawal,
  substituteForFreedBed,
} from "@/modules/applications/domain/substitutes"
import { decideTermCancellation } from "@/modules/applications/domain/term-cancellation"
import {
  ApplicationDecisionTerm,
  StatusChangeCommand,
  StatusChangeResult,
  SubstituteRecord,
  TermStatusDetail,
} from "@/modules/applications/domain/term-status"
import { bedGroup } from "@/modules/applications/domain/waitlist"
import { isWaitlistExpired } from "@/modules/applications/domain/waitlist-expiry"
import {
  SubstitutesRepository,
  SubstituteTermState,
} from "@/modules/applications/repositories/substitutes.repository"
import {
  FreedBedsTransaction,
  TermStatusRepository,
} from "@/modules/applications/repositories/term-status.repository"
import { EventSetupService } from "@/modules/applications/services/event-setup.service"
import { CancellationFeeService } from "@/modules/economics/services/cancellation-fee.service"
import { ApplicationConfirmationMailer } from "@/modules/participants/services/application-confirmation-mailer.service"
import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable, Logger } from "@nestjs/common"

/**
 * Whether a freed bed of the term is filled by the system (US-31): only in a live term of the
 * automatic evaluation mode. From midnight of the first day the waitlist is cancelled (D-064); a
 * bed freed between that moment and the next run of the expiry job must not be given to someone
 * about to be cancelled.
 */
function isBedFilledAutomatically(state: SubstituteTermState): boolean {
  return (
    !state.isCancelled &&
    state.evaluationMode === "AUTOMATIC" &&
    !isWaitlistExpired(state.startsOn, new Date())
  )
}

/** Rejects a status change the domain does not allow; runs under the event lock (US-28). */
function decideStatusChange(
  command: StatusChangeCommand,
): (snapshot: StatusChangeSnapshot) => void {
  return (snapshot: StatusChangeSnapshot): void => {
    if (command.expectedFrom && snapshot.status !== command.expectedFrom)
      throw new AppException(HttpStatus.CONFLICT, "INVALID_STATUS_TRANSITION")
    const actor = command.actorId === null ? "SYSTEM" : "ORGANIZER"
    const rejection = rejectStatusChange(
      snapshot,
      command.to,
      command.isOverCapacityConfirmed,
      actor,
    )
    if (rejection) throw new AppException(HttpStatus.CONFLICT, rejection)
  }
}

/**
 * The one service that changes the status of an application in a term (US-28).
 * Later stories (waitlist, cancellation, manual add) call `applyChange` too,
 * with `actorId: null` when the system acts, so the log and the e-mail stay in
 * one place.
 */
@Injectable()
export class TermStatusService {
  private readonly logger = new Logger(TermStatusService.name)

  constructor(
    private readonly repository: TermStatusRepository,
    private readonly substitutes: SubstitutesRepository,
    private readonly access: OrganizationAccessService,
    private readonly mailer: ApplicationConfirmationMailer,
    private readonly emailQueue: QueuedEmailDispatcher,
    private readonly unitOfWork: UnitOfWork,
    private readonly eventSetup: EventSetupService,
    private readonly cancellationFees: CancellationFeeService,
  ) {}

  async participantChangeOptions(
    user: Identity,
    applicationId: string,
  ): Promise<ParticipantChangeOptions> {
    const options = await this.repository.participantChangeOptions(user.id, applicationId)
    if (!options) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return options
  }

  async withParticipantSelection<T>(
    user: Identity,
    applicationId: string,
    expectedIds: string[] | undefined,
    work: (tx: Transaction, application: TermChangeApplication, currentIds: string[]) => Promise<T>,
  ): Promise<T> {
    const eventId = await this.repository.findParticipantEvent(user.id, applicationId)
    if (!eventId) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const application = await this.repository.findParticipantApplication(
        tx,
        user.id,
        applicationId,
        eventId,
      )
      if (!application) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      const currentIds = currentTermSelection(application.terms, expectedIds)
      if (!currentIds) throw new AppException(HttpStatus.CONFLICT, "TERM_SELECTION_CHANGED")
      return work(tx, application, currentIds)
    })
  }

  /** Before the cancellation start, the participant's selection takes effect in the same request. */
  async changeByParticipant(
    user: Identity,
    applicationId: string,
    preview: ParticipantTermChange,
    locale: Locale,
  ): Promise<ParticipantTermChangeResult> {
    const change = await this.withParticipantSelection(
      user,
      applicationId,
      preview.expectedCurrentTermIds,
      async (tx, application) => {
        if (!participantChangeAllowed(application.event.cancellationStartsOn, new Date())) {
          throw new AppException(HttpStatus.CONFLICT, "CANCELLATION_APPROVAL_REQUIRED")
        }
        const plan = await this.repository.prepareParticipantChange(
          tx,
          application,
          preview.termIds,
        )
        if (!plan) return null
        if (!matchesTermChangePreview(preview, plan)) {
          // A tab opened before previews shipped only knows how to display the server's fallback.
          const fallback =
            locale === "cs"
              ? "Obnovte stránku a před potvrzením zkontrolujte výsledek změny termínu."
              : "Reload the page and review the outcome before confirming the term change."
          throw new AppException(
            HttpStatus.CONFLICT,
            "TERM_CHANGE_OUTCOME_CHANGED",
            preview.expectedOutcomes ? undefined : fallback,
          )
        }
        return this.repository.saveParticipantChange(tx, application, plan, (beds, within) =>
          this.fillFreedBeds(beds, within),
        )
      },
    )
    if (change) await this.mailer.sendApplicationChange(change)
    this.sendFilledBedEmails(change?.freedBeds ?? [])
    return { addedTerms: change?.addedTerms ?? [] }
  }

  /** Terms of the event an organizer can put the application in (US-33). */
  async changeOptionsForOrganizer(
    user: Identity,
    applicationId: string,
  ): Promise<(ParticipantTermOption & { canAdd: boolean })[]> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const options = await this.repository.organizerChangeOptions(organizationId, applicationId)
    if (!options) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    // The repository only offers unselected terms that can still be added.
    return options.terms.map((term) => ({ ...term, canAdd: !term.selected }))
  }

  /** What an organizer's change of terms would do, before it is saved (US-33). */
  async previewChangeByOrganizer(
    user: Identity,
    applicationId: string,
    termIds: string[],
    addOnly: boolean,
  ): Promise<TermChangeImpact> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const impact = await this.repository.previewTermChange(
      organizationId,
      applicationId,
      termIds,
      addOnly,
    )
    if (!impact) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return impact
  }

  /**
   * An organizer changes the terms of an application (US-33) in the same transaction as the
   * participant's own change; a term without a free bed needs `isOverCapacityConfirmed`.
   * Tells the applicant by one e-mail about the change.
   */
  async changeTermsByOrganizer(
    user: Identity,
    applicationId: string,
    termIds: string[],
    isOverCapacityConfirmed: boolean,
    addOnly: boolean,
  ): Promise<{ changed: boolean; changedAt: Date; changedByName: string | null }> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const change = await this.repository.changeTermsByOrganizer(
      organizationId,
      applicationId,
      termIds,
      user.id,
      isOverCapacityConfirmed,
      addOnly,
      (beds, within) => this.fillFreedBeds(beds, within),
      (termId, within) =>
        this.cancellationFees.releaseForRestoredTerm(
          within,
          applicationId,
          termId,
          organizationId,
          user.id,
        ),
    )
    if (change === undefined) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    if (change) await this.mailer.sendApplicationChange(change)
    this.sendFilledBedEmails(change?.freedBeds ?? [])
    return { changed: change !== null, changedAt: new Date(), changedByName: user.name }
  }

  /** What a withdrawal entered by an organizer would do to the money, before it is saved (US-32). */
  async previewWithdrawalByOrganizer(
    user: Identity,
    applicationId: string,
    termIds: string[],
  ): Promise<WithdrawalImpact> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const preview = await this.repository.previewWithdrawal(organizationId, applicationId, termIds)
    if (!preview) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    // US-546: name the substitute the system confirms into each confirmed bed that is given up.
    const terms = await Promise.all(
      preview.impact.terms.map(async (term) => {
        if (!term.isWithdrawn || term.status !== "CONFIRMED") return term
        const state = await this.substitutes.findTermStateById(term.termId)
        if (!state || !isBedFilledAutomatically(state)) return term
        const next = substituteAfterWithdrawal(
          state,
          state.waitlisted,
          preview.gender,
          state.roomMode,
        )
        const substitute = state.waitlisted.find((row) => row.applicationId === next?.applicationId)
        return {
          ...term,
          substitute: substitute
            ? {
                applicationId: substitute.applicationId,
                firstName: substitute.firstName,
                lastName: substitute.lastName,
              }
            : null,
        }
      }),
    )
    return { ...preview.impact, terms }
  }

  /**
   * An organizer withdraws the participant from the given terms (US-32): the terms become
   * cancelled, the change is logged with the organizer and the applicant gets one e-mail. With
   * `expectedSubstitutes` (what the preview showed) it is refused when the substitute differs now.
   */
  async withdrawByOrganizer(
    user: Identity,
    applicationId: string,
    termIds: string[],
    expectedSubstitutes?: { termId: string; applicationId: string | null }[],
  ): Promise<{ changedAt: Date; changedByName: string | null }> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    // The waitlist may have changed since the preview the organizer confirmed. The check runs under
    // the event lock, where nobody else can change the waitlist, so the substitute the warning
    // named is the one `fillFreedBeds` picks next; nothing is written when it differs (US-546).
    const assertPreviewHolds = expectedSubstitutes
      ? async () => {
          const current = await this.previewWithdrawalByOrganizer(user, applicationId, termIds)
          const isChanged = current.terms.some(
            (term) =>
              term.isWithdrawn &&
              (term.substitute?.applicationId ?? null) !==
                (expectedSubstitutes.find((row) => row.termId === term.termId)?.applicationId ??
                  null),
          )
          if (isChanged) {
            throw new AppException(HttpStatus.CONFLICT, "WITHDRAWAL_SUBSTITUTE_CHANGED")
          }
        }
      : undefined
    const change = await this.repository.withdrawTermsByOrganizer(
      organizationId,
      applicationId,
      termIds,
      user.id,
      assertPreviewHolds,
      (beds, within) => this.fillFreedBeds(beds, within),
    )
    if (change === undefined) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    // The mailer logs a failed delivery itself and never throws.
    if (change) await this.mailer.sendApplicationChange(change)
    this.sendFilledBedEmails(change?.freedBeds ?? [])
    return { changedAt: new Date(), changedByName: user.name }
  }

  /**
   * US-131: cancels the term with every application in it that is not archived, logs each as the
   * organizer's change and queues one e-mail (no. 15) per applicant. Returns how many applications
   * were cancelled. The e-mails go out after the request; a failed delivery never fails the
   * cancellation, the queue records it. Refunds are the organizer's own work (D-080).
   */
  async cancelTerm(
    user: Identity,
    eventId: string,
    termId: string,
    reason: string | null,
  ): Promise<number> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    // Under the event lock like every other change, so no application lands in the term meanwhile.
    const cancelledCount = await this.unitOfWork.forEvent(eventId, async (tx) => {
      const state = await this.repository.findTermCancellationState(tx, {
        organizationId,
        eventId,
        termId,
      })
      if (!state) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      const decision = decideTermCancellation(state, { reason, actorId: user.id, now: new Date() })
      if (decision.rejection) throw new AppException(HttpStatus.CONFLICT, decision.rejection)
      await this.eventSetup.preserveCompletedSetup(tx, eventId, organizationId)
      await this.repository.saveTermCancellation(tx, organizationId, decision.cancellation)
      await this.eventSetup.launchDueRegistration(tx, eventId)
      return decision.cancellation.statusChanges.length
    })
    this.emailQueue.kick()
    return cancelledCount
  }

  async getTerms(user: Identity, applicationId: string): Promise<TermStatusDetail[]> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    return this.repository.findTerms(applicationId, organizationId)
  }

  /** Records of confirmations from the waitlist in a term of an event (US-105), newest first. */
  async getSubstituteRecords(
    user: Identity,
    eventId: string,
    termId: string,
  ): Promise<SubstituteRecord[]> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const records = await this.repository.findSubstituteRecords(organizationId, eventId, termId)
    if (!records) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return records
  }

  /** An organizer changes the status by hand; the acting user comes from the session. */
  async changeByOrganizer(
    user: Identity,
    applicationId: string,
    termId: string,
    to: StatusChangeCommand["to"],
    isOverCapacityConfirmed: boolean,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    await this.applyChange({
      organizationId,
      applicationId,
      termId,
      to,
      actorId: user.id,
      isOverCapacityConfirmed,
    })
  }

  async decideApplication(
    user: Identity,
    applicationId: string,
    to: Exclude<StatusChangeCommand["to"], "TO_EVALUATE" | "ARCHIVED">,
    terms: ApplicationDecisionTerm[],
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const email = await this.unitOfWork.run(async (tx) => {
      const results: StatusChangeResult[] = []
      for (const { termId, expectedFrom, confirmOverCapacity } of terms) {
        const command = {
          organizationId,
          applicationId,
          termId,
          to,
          actorId: user.id,
          expectedFrom,
          isOverCapacityConfirmed: confirmOverCapacity === true,
        }
        const result = await this.repository.changeStatusInTransaction(tx, command, (snapshot) => {
          const rejection = rejectApplicationListDecision(snapshot, command, new Date())
          if (rejection) throw new AppException(HttpStatus.CONFLICT, rejection)
        })
        if (!result) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
        results.push(result)
      }
      return applicationDecisionEmail(results, user.id)
    })
    await this.mailer.sendApplicationChange(email)
  }

  /** Stores the change with its log entry and tells the applicant. */
  async applyChange(command: StatusChangeCommand): Promise<StatusChangeResult> {
    const result = await this.repository.changeStatus(command, decideStatusChange(command), {
      // The one moved to the waitlist does not take the bed it has just given up (organizer's decision).
      fillFreedBeds: (beds, within) =>
        this.fillFreedBeds(beds, within, { except: command.applicationId }),
    })
    if (!result) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    if (command.isEmailQueued) this.emailQueue.kick()
    // The mailer logs a failed delivery itself and never throws.
    else await this.mailer.sendApplicationChange(statusChangeEmail(result, command.actorId))
    if (result.from === "CONFIRMED") {
      this.sendFilledBedEmails([{ termId: command.termId, gender: result.gender }])
    }
    return result
  }

  /**
   * US-31: in the automatic evaluation mode the system confirms the first eligible substitute of
   * the bed group of each bed that was freed, one substitute per freed bed; the applicant gets
   * the e-mail with payment details of the one status change. Beds that were free before are not
   * filled (an organizer adds a bed for someone and leaves it empty, PM 13. 11.), and a bigger
   * capacity never calls this: it only makes the organizer's notice appear (US-104). In the
   * manual mode it does nothing, the organizer confirms the proposal.
   *
   * Runs in the transaction that freed the bed, under its event lock (`within`), so a submission
   * waiting for the lock never takes the bed ahead of the waitlist (D-108). The e-mail is queued
   * in that transaction; `sendFilledBedEmails` sends it after the commit.
   */
  async fillFreedBeds(
    beds: FreedBed[],
    within: FreedBedsTransaction,
    options: { except?: string } = {},
  ): Promise<void> {
    for (const { termId, gender } of beds) {
      const state = await within.findTermState(termId)
      if (!state || !isBedFilledAutomatically(state)) continue
      const next = substituteForFreedBed(
        state,
        state.waitlisted,
        bedGroup(state.roomMode, gender),
        options.except,
      )
      if (!next) continue
      const command: StatusChangeCommand = {
        organizationId: state.organizationId,
        applicationId: next.applicationId,
        termId,
        to: "CONFIRMED",
        actorId: null,
        isOverCapacityConfirmed: false,
        isEmailQueued: true,
      }
      try {
        await within.changeStatus(command, decideStatusChange(command))
      } catch (error) {
        // The decision reads the same state under the same lock, so it should agree; when it does
        // not, it refuses before anything is written and the bed stays free for the organizer.
        const isRefused =
          error instanceof AppException &&
          (error.code === "CAPACITY_EXCEEDED" || error.code === "INVALID_STATUS_TRANSITION")
        if (!isRefused) throw error
        this.logger.warn(`A freed bed of term ${termId} was not filled: ${error.code}`)
      }
    }
  }

  /** After the commit of a change that freed beds: sends the e-mails `fillFreedBeds` queued. */
  sendFilledBedEmails(beds: FreedBed[]): void {
    if (beds.length > 0) this.emailQueue.kick()
  }
}
