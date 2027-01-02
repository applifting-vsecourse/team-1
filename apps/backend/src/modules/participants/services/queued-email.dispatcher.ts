import { EmailService } from "@/core/email/interfaces/email-service.interface"
import { EmailFailureService } from "@/core/email/queue/email-failure.service"
import { ClaimedEmailJob } from "@/core/email/queue/email-job.repository"
import { EmailQueueWorker } from "@/core/email/queue/email-queue.worker"
import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { canRequestChangePayment } from "@/modules/participants/domain/confirmation-email"
import { QueuedEmail } from "@/modules/participants/domain/queued-email"
import { QueuedEmailRepository } from "@/modules/participants/repositories/queued-email.repository"
import { ApplicationConfirmationMailer } from "@/modules/participants/services/application-confirmation-mailer.service"
import { Config } from "@/shared/config/config.service"
import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from "@nestjs/common"

/**
 * Runs the e-mail queue in the server process (#737): right after an action that added jobs
 * (`kick`) and every `EMAIL_QUEUE_INTERVAL_MS` for retries and for jobs left over by a restart
 * (0 switches the timer off).
 */
@Injectable()
export class QueuedEmailDispatcher implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(QueuedEmailDispatcher.name)
  private readonly worker: EmailQueueWorker
  private timer?: NodeJS.Timeout
  private readonly named = new Map<string, string[]>()
  private isRunning = false
  private isRequestedAgain = false

  constructor(
    @Inject("EmailService") email: EmailService,
    jobs: PrismaEmailJobRepository,
    failures: EmailFailureService,
    mailer: ApplicationConfirmationMailer,
    outdated: QueuedEmailRepository,
    private readonly config: Config,
  ) {
    // The payload was written by `queuedEmailJob`.
    const read = (job: ClaimedEmailJob) => job.payload as QueuedEmail
    this.worker = new EmailQueueWorker(
      jobs,
      failures,
      email,
      async (job) => {
        const current = await outdated.withCurrentDebt(read(job))
        // The terms the message names now, which a debt paid meanwhile may have narrowed.
        if (current.template === "PAYMENT_OVERDUE") this.named.set(job.id, current.basis.termIds)
        return mailer.renderQueued(current)
      },
      undefined,
      (job) => outdated.isOutdated(read(job)),
      (job) => {
        const queued = read(job)
        return (
          queued.template === "PAYMENT_OVERDUE" ||
          (queued.template === "APPLICATION_CHANGE" && canRequestChangePayment(queued.data))
        )
      },
      (job, tx) => {
        this.named.delete(job.id)
        return outdated.releaseReminder(read(job), tx)
      },
      async (job, sentAt, tx) => {
        const queued = read(job)
        const named = this.named.get(job.id)
        this.named.delete(job.id)
        // Rendering always precedes a send of a reminder; without it nothing is marked delivered.
        await outdated.markReminderDelivered(queued, sentAt, named ?? [], tx)
      },
    )
  }

  onApplicationBootstrap(): void {
    const interval = this.config.emailQueueIntervalMs
    if (interval <= 0) return
    this.timer = setInterval(() => this.kick(), interval)
    this.timer.unref()
    setTimeout(() => this.kick(), 5_000).unref()
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer)
  }

  /** Starts sending without making the caller wait. */
  kick(): void {
    // A running drain may be past its last look at the queue: it looks once more.
    this.isRequestedAgain = true
    if (!this.isRunning) void this.run()
  }

  private async run(): Promise<void> {
    this.isRunning = true
    try {
      while (this.isRequestedAgain) {
        this.isRequestedAgain = false
        try {
          await this.worker.drain()
        } finally {
          // Jobs are delivered one at a time, so what is left belongs to attempts that did not send.
          this.named.clear()
        }
      }
    } catch (error) {
      this.logger.error(`E-mail queue failed: ${error instanceof Error ? error.message : error}`)
    } finally {
      this.isRunning = false
    }
  }
}
