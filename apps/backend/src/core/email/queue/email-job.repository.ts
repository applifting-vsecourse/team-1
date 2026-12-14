import { Locale } from "@/core/email/locale"
import { EmailJobTemplate, Prisma } from "@/generated/prisma/client"

export type EmailContent = { subject: string; html: string }

export const EMAIL_JOB_OUTDATED = "Outdated: a newer change overtook the message"

export type NewEmailJob = {
  organizationId: string
  eventId: string
  applicationId: string
  template: EmailJobTemplate
  recipient: string
  locale: Locale
  dedupeKey: string
  /** Template data; has to survive JSON. */
  data: object
}

export type ClaimedEmailJob = {
  id: string
  /** Unique per business event and message; also the provider's idempotency key. */
  dedupeKey: string
  recipient: string
  /** Template data for rendering. */
  payload: unknown
  /** Stored before sending. May be refreshed when content is live and no attempt could have sent it. */
  content: EmailContent | null
  /** This one included. */
  attempts: number
  firstAttemptAt: Date
  mayHaveBeenSent: boolean
  /** The previous worker never reported back (restart, crash) while sending it. */
  isAbandoned: boolean
}

export abstract class EmailJobRepository {
  /**
   * Takes the oldest job that is due, or abandoned for longer than the lease, so that no other
   * worker takes it, and counts the attempt. Null when there is none.
   */
  abstract claimNext(now: Date): Promise<ClaimedEmailJob | null>
  abstract saveContent(id: string, content: EmailContent): Promise<void>
  /** Also drops the payload and the content: they hold personal data and an access link. */
  abstract markSent(
    id: string,
    sentAt: Date,
    alsoInTransaction?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void>
  abstract scheduleRetry(
    id: string,
    retry: { nextAttemptAt: Date; mayHaveBeenSent: boolean; error: string },
  ): Promise<void>
  /** `alsoInTransaction` runs in the same transaction, so the end state and its side effect go together. */
  abstract giveUp(
    id: string,
    status: "FAILED" | "UNCERTAIN",
    error: string,
    alsoInTransaction?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void>
}
