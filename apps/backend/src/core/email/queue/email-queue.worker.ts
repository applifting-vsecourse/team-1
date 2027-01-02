import { EmailDeliveryError } from "@/core/email/interfaces/email-delivery.error"
import { EmailService } from "@/core/email/interfaces/email-service.interface"
import { afterFailure, canSendSafely } from "@/core/email/queue/delivery-policy"
import type { EmailFailureService } from "@/core/email/queue/email-failure.service"
import {
  ClaimedEmailJob,
  EMAIL_JOB_OUTDATED,
  EmailContent,
  EmailJobRepository,
} from "@/core/email/queue/email-job.repository"
import { EmailOutdatedError } from "@/core/email/queue/email-outdated.error"
import type { Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { Logger } from "@nestjs/common"

/** About 5 e-mails a second; Resend allows 10 requests a second for the whole team. */
const SEND_PAUSE_MS = 200

export type EmailJobRenderer = (job: ClaimedEmailJob) => Promise<EmailContent>

/** Sends the queued e-mails one by one. A failure is recorded on its job and never thrown. */
export class EmailQueueWorker {
  private readonly logger = new Logger(EmailQueueWorker.name)

  constructor(
    private readonly jobs: EmailJobRepository,
    private readonly failures: Pick<EmailFailureService, "giveUp">,
    private readonly email: EmailService,
    private readonly render: EmailJobRenderer,
    private readonly pauseMs = SEND_PAUSE_MS,
    /** Whether a newer change overtook what the message announces. */
    private readonly isOutdated: (job: ClaimedEmailJob) => Promise<boolean> = async () => false,
    /** Payment instructions can become stale between attempts. */
    private readonly hasLiveContent: (job: ClaimedEmailJob) => boolean = () => false,
    /** Runs in the transaction that drops a job no attempt could have sent. */
    private readonly onNotSent: (
      job: ClaimedEmailJob,
      tx: Transaction,
    ) => Promise<void> = async () => {},
    /** Runs in the transaction that records the delivery. */
    private readonly onSent: (
      job: ClaimedEmailJob,
      sentAt: Date,
      tx: Prisma.TransactionClient,
    ) => Promise<void> = async () => {},
  ) {}

  /** Works until nothing is due. */
  async drain(clock: () => Date = () => new Date()): Promise<void> {
    for (let job = await this.jobs.claimNext(clock()); job;) {
      await this.deliver(job, clock())
      await new Promise((resolve) => setTimeout(resolve, this.pauseMs))
      job = await this.jobs.claimNext(clock())
    }
  }

  private async deliver(job: ClaimedEmailJob, now: Date): Promise<void> {
    const isProviderIdempotent = this.email.isIdempotent === true
    // Without stored content the previous worker stopped before it could send.
    const mayHaveBeenSent = job.mayHaveBeenSent || (job.isAbandoned && job.content !== null)
    const { firstAttemptAt } = job
    if (!canSendSafely({ mayHaveBeenSent, firstAttemptAt, isProviderIdempotent, now })) {
      await this.failures.giveUp(job.id, "UNCERTAIN", "The result of an earlier attempt is unknown")
      this.logger.error(`Not repeating an e-mail to ${job.recipient}: it may have been sent`)
      return
    }

    let content = job.content
    try {
      if (await this.isOutdated(job)) {
        await this.dropOutdated(job, mayHaveBeenSent)
        return
      }
      if (!content || this.hasLiveContent(job)) {
        const rendered = await this.render(job)
        if (!content || rendered.subject !== content.subject || rendered.html !== content.html) {
          if (mayHaveBeenSent) {
            // The same idempotency key cannot be retried with a different message.
            await this.failures.giveUp(job.id, "UNCERTAIN", EMAIL_JOB_OUTDATED)
            return
          }
          await this.jobs.saveContent(job.id, rendered)
          content = rendered
        }
      }
    } catch (error) {
      if (error instanceof EmailOutdatedError) {
        await this.dropOutdated(job, mayHaveBeenSent)
        return
      }
      await this.recordFailure(job, error, "NOT_SENT", mayHaveBeenSent, now)
      return
    }

    let providerMessageId: string | void
    try {
      providerMessageId = await this.email.sendEmail(job.recipient, content.subject, content.html, {
        idempotencyKey: job.dedupeKey,
        jobId: job.id,
      })
    } catch (error) {
      const outcome = error instanceof EmailDeliveryError ? error.outcome : "UNKNOWN"
      await this.recordFailure(job, error, outcome, mayHaveBeenSent, now)
      return
    }
    // Outside the try: when this write fails, the job stays claimed and counts as abandoned.
    await this.jobs.markSent(job.id, now, providerMessageId ?? null, (tx) =>
      this.onSent(job, now, tx),
    )
  }

  private async dropOutdated(job: ClaimedEmailJob, mayHaveBeenSent: boolean): Promise<void> {
    // Only a message that provably never left gives back what it had reserved, in the same
    // transaction that ends the job: a restart between the two would strand the reservation.
    await this.failures.giveUp(
      job.id,
      mayHaveBeenSent ? "UNCERTAIN" : "FAILED",
      EMAIL_JOB_OUTDATED,
      (tx) => this.onNotSent(job, tx),
    )
    this.logger.warn(`Not sending an outdated e-mail to ${job.recipient}`)
  }

  private async recordFailure(
    job: ClaimedEmailJob,
    error: unknown,
    outcome: EmailDeliveryError["outcome"],
    mayHaveBeenSent: boolean,
    now: Date,
  ): Promise<void> {
    const reason = error instanceof Error ? error.message : "unknown error"
    const verdict = afterFailure({
      attempts: job.attempts,
      outcome,
      mayHaveBeenSent,
      isProviderIdempotent: this.email.isIdempotent === true,
      now,
    })
    this.logger.error(
      `E-mail to ${job.recipient} failed (attempt ${job.attempts}, ${verdict.status}): ${reason}`,
    )
    if (verdict.status === "PENDING") {
      const { nextAttemptAt } = verdict
      await this.jobs.scheduleRetry(job.id, {
        nextAttemptAt,
        mayHaveBeenSent: verdict.mayHaveBeenSent,
        error: reason,
      })
    } else {
      // FAILED is certainly not delivered, so what the message had reserved is given back.
      await this.failures.giveUp(job.id, verdict.status, reason, (tx) => this.onNotSent(job, tx))
    }
  }
}
