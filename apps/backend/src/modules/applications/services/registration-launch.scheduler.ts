import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common"
import { RegistrationLaunchService } from "./registration-launch.service"

@Injectable()
export class RegistrationLaunchScheduler implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(RegistrationLaunchScheduler.name)
  private timer?: NodeJS.Timeout
  private running = false

  constructor(private readonly registrations: RegistrationLaunchService) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), 5_000).unref()
    void this.run()
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer)
  }

  private async run(): Promise<void> {
    if (this.running) return
    this.running = true
    try {
      await this.registrations.launchDue()
    } catch (error) {
      this.logger.error("Scheduled registration launch failed", error)
    } finally {
      this.running = false
    }
  }
}
