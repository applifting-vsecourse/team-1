import { Locale } from "@/core/email/locale"
import { NewEmailJob } from "@/core/email/queue/email-job.repository"
import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { termLabel } from "@/modules/applications/domain/term-label"
import {
  buildNotification,
  isoDay,
  NewNotification,
} from "@/modules/notifications/domain/notification"
import { resolveChangeEmailLocale } from "@/modules/participants/domain/change-email-locale"
import { queuedEmailJob } from "@/modules/participants/domain/queued-email"
import { TermCancelledNotice } from "@/modules/participants/domain/submission-confirmation"
import { Gender } from "@/shared/domain/gender"

/**
 * US-131: the organizer cancels a term. The term is cancelled together with the application in it
 * in every status except archived; one that is already cancelled stays as it is. Each cancelled
 * application is the organizer's status change in the log of US-28, a bell notification for an
 * applicant with an account and e-mail no. 15. Refunds are the organizer's own work (D-080).
 */

/** One application in the term, as read under the event lock. */
export type TermCancellationApplication = {
  applicationTermId: string
  status: ApplicationTermStatus
  applicationId: string
  userId: string | null
  email: string
  firstName: string
  lastName: string
  gender: Gender
  accessToken: string
  /** The application's own language. */
  locale: Locale
  /** D-078: `User.locale` of its account, null without an account or when unset. */
  userLocale: Locale | null
  /** D-078: the language of the oldest application of that account, null without an account. */
  firstApplicationLocale: Locale | null
}

/** What the cancellation decides on, read under the event lock. */
export type TermCancellationState = {
  organizationId: string
  eventId: string
  eventName: string
  organizationName: string
  term: {
    id: string
    name: string | null
    startsOn: Date
    endsOn: Date
    cancelledAt: Date | null
  }
  /** Every application in the term, in the order of application numbers. */
  applications: TermCancellationApplication[]
}

/** What the cancellation writes, in one transaction. */
export type TermCancellation = {
  termId: string
  cancelledAt: Date
  reason: string | null
  statusChanges: {
    applicationTermId: string
    fromStatus: ApplicationTermStatus
    toStatus: "CANCELLED"
    changedById: string
  }[]
  notifications: NewNotification[]
  emails: NewEmailJob[]
}

export type TermCancellationDecision =
  { rejection: "TERM_CANCELLED" } | { rejection: null; cancellation: TermCancellation }

/** Archived applications keep their status; cancelled ones have nothing to change. */
function isCancelledWithTerm(status: ApplicationTermStatus): boolean {
  return status !== "CANCELLED" && status !== "ARCHIVED"
}

export function decideTermCancellation(
  state: TermCancellationState,
  input: { reason: string | null; actorId: string; now: Date },
): TermCancellationDecision {
  // A term is cancelled once.
  if (state.term.cancelledAt) return { rejection: "TERM_CANCELLED" }

  const affected = state.applications.filter((row) => isCancelledWithTerm(row.status))
  const notifications = affected
    .map((row) =>
      // The bell of the applicant: the same event as e-mail no. 15.
      buildNotification({
        userId: row.userId,
        applicationId: row.applicationId,
        kind: "TERM_CANCELLED",
        params: {
          eventName: state.eventName,
          participantName: `${row.firstName} ${row.lastName}`,
          termStartsOn: isoDay(state.term.startsOn),
          termEndsOn: isoDay(state.term.endsOn),
          fromStatus: row.status,
          toStatus: "CANCELLED",
        },
      }),
    )
    .filter((notification): notification is NewNotification => notification !== null)
  const emails = affected.map((row) => {
    // D-078: the user's preferred language, else the language of their first application.
    const locale = resolveChangeEmailLocale({
      userLocale: row.userLocale,
      firstApplicationLocale: row.firstApplicationLocale ?? row.locale,
    })
    const notice: TermCancelledNotice = {
      email: row.email,
      locale,
      eventName: state.eventName,
      organizationName: state.organizationName,
      termName: termLabel(state.term, locale),
      gender: row.gender,
      firstName: row.firstName,
      lastName: row.lastName,
      accessToken: row.accessToken,
    }
    // A term is cancelled once, so one key per term and application.
    return queuedEmailJob(
      {
        organizationId: state.organizationId,
        eventId: state.eventId,
        applicationId: row.applicationId,
      },
      `term-cancelled:${state.term.id}:${row.applicationId}`,
      { template: "TERM_CANCELLED", data: notice },
    )
  })

  return {
    rejection: null,
    cancellation: {
      termId: state.term.id,
      cancelledAt: input.now,
      reason: input.reason,
      statusChanges: affected.map((row) => ({
        applicationTermId: row.applicationTermId,
        fromStatus: row.status,
        toStatus: "CANCELLED",
        changedById: input.actorId,
      })),
      notifications,
      emails,
    },
  }
}
