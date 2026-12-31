import { sendHeartbeat } from "@/core/heartbeat/heartbeat"
import { Config } from "@/shared/config/config.service"
import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common"
import * as Sentry from "@sentry/nestjs"
import { BackupTarget, backupTarget } from "./backup-target"
import { BackupCommandError, backUpDatabase } from "./database-backup"

const INTERVAL_MS = 30 * 60_000
// After the start: every deploy restarts the backend, so the clock begins anew each time.
const FIRST_RUN_MS = 60_000

/**
 * Backs the database up from inside the backend: nothing outside the server can reach it.
 * A failure goes to the log, Sentry and the heartbeat, never to the users of the app.
 */
@Injectable()
export class DatabaseBackupScheduler implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseBackupScheduler.name)
  private timers: NodeJS.Timeout[] = []
  private isRunning = false

  constructor(private readonly config: Config) {}

  onApplicationBootstrap(): void {
    const target = this.target()
    if (!target) return
    this.timers = [
      setTimeout(() => void this.run(target), FIRST_RUN_MS).unref(),
      setInterval(() => void this.run(target), INTERVAL_MS).unref(),
    ]
  }

  onApplicationShutdown(): void {
    this.timers.forEach((timer) => clearTimeout(timer))
  }

  private target(): BackupTarget | null {
    try {
      return backupTarget({
        databaseUrl: process.env.DATABASE_URL,
        passphrase: this.config.backupPassphrase,
        endpoint: this.config.backupS3Endpoint,
        bucket: this.config.backupS3Bucket,
        accessKeyId: this.config.backupS3AccessKeyId,
        secretAccessKey: this.config.backupS3SecretAccessKey,
      })
    } catch (error) {
      this.report(error)
      return null
    }
  }

  private async run(target: BackupTarget): Promise<void> {
    if (this.isRunning) return
    this.isRunning = true
    try {
      const key = await backUpDatabase(target)
      this.logger.log(`Database backed up to ${key}`)
      await sendHeartbeat(this.config.backupHeartbeatUrl, true)
    } catch (error) {
      this.report(error)
      await sendHeartbeat(this.config.backupHeartbeatUrl, false)
    } finally {
      this.isRunning = false
    }
  }

  private report(error: unknown): void {
    const detail = error instanceof BackupCommandError ? `: ${error.stderr}` : ""
    this.logger.error(
      `Database backup failed: ${error instanceof Error ? error.message : "unknown error"}${detail}`,
    )
    Sentry.captureException(error)
  }
}
