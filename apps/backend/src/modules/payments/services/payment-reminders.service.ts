import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import {
  isDueForAutomaticReminder,
  isSendableByHand,
  isWaitingForReminder,
  owedCzk,
  ReminderTerm,
} from "@/modules/payments/domain/payment-reminder-message"
import {
  PaymentRemindersRepository,
  ReminderSender,
} from "@/modules/payments/repositories/payment-reminders.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { ForbiddenException, HttpStatus, Injectable } from "@nestjs/common"

export type ReminderRow = {
  applicationId: string
  applicationTermId: string
  firstName: string
  lastName: string
  termNumber: number
  termName: string | null
  startsOn: Date
  endsOn: Date
  owedCzk: number
}

export type ReminderPreview = { applications: number; rows: ReminderRow[] }

function toRow(term: ReminderTerm): ReminderRow {
  return {
    applicationId: term.applicationId,
    applicationTermId: term.applicationTermId,
    firstName: term.firstName,
    lastName: term.lastName,
    termNumber: term.termNumber,
    termName: term.termName,
    startsOn: term.startsOn,
    endsOn: term.endsOn,
    owedCzk: owedCzk(term),
  }
}

function byApplication(terms: ReminderTerm[]): Map<string, ReminderTerm[]> {
  const groups = new Map<string, ReminderTerm[]>()
  for (const term of terms)
    groups.set(term.applicationId, [...(groups.get(term.applicationId) ?? []), term])
  return groups
}

@Injectable()
export class PaymentRemindersService {
  constructor(
    private readonly repository: PaymentRemindersRepository,
    private readonly access: OrganizationAccessService,
    private readonly emailQueue: QueuedEmailDispatcher,
  ) {}

  /** Terms an organizer could remind right now: what the manual send selects from. */
  async waiting(user: Identity, eventId: string): Promise<ReminderRow[]> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const now = new Date()
    const terms = await this.repository.findUnsent(eventId, organizationId)
    return terms.filter((term) => isWaitingForReminder(term, now)).map(toRow)
  }

  /** What switching the automatic send on would send straight away. */
  async previewAutomatic(user: Identity, eventId: string): Promise<ReminderPreview> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.dueNow(eventId, organizationId, new Date())
  }

  async send(user: Identity, eventId: string, termIds: string[]): Promise<ReminderRow[]> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const now = new Date()
    const requested = await this.repository.findRequested(eventId, organizationId, termIds)
    const unique = new Set(termIds)
    // A foreign and a missing id look the same from outside: 403, as everywhere in access checks.
    if (requested.length !== unique.size) throw new ForbiddenException()
    if (requested.some((term) => !isSendableByHand(term, now)))
      throw new AppException(HttpStatus.CONFLICT, "PAYMENT_REMINDER_NOT_ALLOWED")
    // A term that was unsent in this picture must still be unsent under the lock, so a double
    // click or the scheduler cannot make it go out twice; a repeat of a sent one is deliberate.
    const unsentIds = requested
      .filter((term) => term.paymentReminderSentAt === null)
      .map((term) => term.applicationTermId)
    const sent = await this.queueGroups(
      requested,
      organizationId,
      { userId: user.id },
      now,
      unsentIds,
    )
    // Groups are claimed one by one, so a later one may lose a race after earlier ones went out.
    // Only when nothing went out is the caller's picture plainly stale; otherwise the answer lists
    // what was sent, so a retry cannot send it twice.
    if (sent.length === 0)
      throw new AppException(HttpStatus.CONFLICT, "PAYMENT_REMINDER_NOT_ALLOWED")
    return sent.map(toRow)
  }

  /** Switches the automatic send; switching it on sends to the terms already past due at once. */
  async setAutomatic(
    user: Identity,
    eventId: string,
    isEnabled: boolean,
  ): Promise<{ sent: number }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    if (!isEnabled) {
      await this.repository.setAutomatic(eventId, organizationId, false)
      return { sent: 0 }
    }
    // The flag is saved first: a failed save sends nothing. The batch does not depend on the flag
    // (the organizer confirmed it), and a scheduler run that wins a term meanwhile only lowers the
    // count, because each term is claimed under the application lock.
    await this.repository.setAutomatic(eventId, organizationId, true)
    const now = new Date()
    const due = await this.dueTerms(eventId, organizationId, now)
    const sent = await this.queueGroups(due, organizationId, null, now, [], false)
    return { sent: new Set(sent.map((term) => term.applicationId)).size }
  }

  async setApplicationDisabled(
    user: Identity,
    applicationId: string,
    isDisabled: boolean,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    await this.repository.setApplicationDisabled(
      applicationId,
      organizationId,
      isDisabled ? user.id : null,
      new Date(),
    )
  }

  /** The scheduler's run over every event with the automatic send on. Returns applications reminded. */
  async runAutomatic(now: Date): Promise<number> {
    const terms = await this.repository.findUnsentOfAutomaticEvents()
    const due = terms.filter((term) => isDueForAutomaticReminder(term, now))
    const sent = await this.queueGroups(due, null, null, now)
    return new Set(sent.map((term) => term.applicationId)).size
  }

  private async dueNow(
    eventId: string,
    organizationId: string,
    now: Date,
  ): Promise<ReminderPreview> {
    const due = await this.dueTerms(eventId, organizationId, now)
    return {
      applications: new Set(due.map((term) => term.applicationId)).size,
      rows: due.map(toRow),
    }
  }

  private async dueTerms(
    eventId: string,
    organizationId: string,
    now: Date,
  ): Promise<ReminderTerm[]> {
    const terms = await this.repository.findUnsent(eventId, organizationId)
    return terms.filter((term) => isDueForAutomaticReminder(term, now))
  }

  private async queueGroups(
    terms: ReminderTerm[],
    organizationId: string | null,
    sender: ReminderSender,
    now: Date,
    unsentIds: string[] = [],
    dependsOnAutomation = sender === null,
  ): Promise<ReminderTerm[]> {
    const groups = byApplication(terms)
    const sent: ReminderTerm[] = []
    for (const [applicationId, group] of groups) {
      const claimed = await this.repository.queue(
        {
          applicationId,
          organizationId: organizationId ?? group[0]!.organizationId,
          termIds: group.map((term) => term.applicationTermId),
          now,
          dependsOnAutomation,
          unsentIds: group
            .map((term) => term.applicationTermId)
            .filter((id) => unsentIds.includes(id)),
        },
        sender,
      )
      sent.push(...claimed)
    }
    if (sent.length) this.emailQueue.kick()
    return sent
  }
}
