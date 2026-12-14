import { PaymentRemindersService } from "@/modules/payments/services/payment-reminders.service"
import { Config } from "@/shared/config/config.service"
import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common"

/**
 * Sends the automatic payment reminders shortly after start and then every
 * `PAYMENT_REMINDER_INTERVAL_MS` (default an hour; 0 switches it off). Idempotent and safe across
 * instances: `PaymentRemindersRepository.queue` claims each term under a row lock.
 */
@Injectable()
export class PaymentReminderScheduler implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(PaymentReminderScheduler.name)
  private timer?: NodeJS.Timeout
  private isRunning = false

  constructor(
    private readonly reminders: PaymentRemindersService,
    private readonly config: Config,
  ) {}

  onApplicationBootstrap(): void {
    const interval = this.config.paymentReminderIntervalMs
    if (interval <= 0) return
    this.timer = setInterval(() => void this.run(), interval)
    this.timer.unref()
    setTimeout(() => void this.run(), 5_000).unref()
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer)
  }

  async run(): Promise<void> {
    if (this.isRunning) return
    this.isRunning = true
    try {
      const reminded = await this.reminders.runAutomatic(new Date())
      if (reminded > 0) this.logger.log(`Queued payment reminders for ${reminded} application(s)`)
    } catch (error) {
      this.logger.error(
        `Payment reminders failed: ${error instanceof Error ? error.message : error}`,
      )
    } finally {
      this.isRunning = false
    }
  }
}
