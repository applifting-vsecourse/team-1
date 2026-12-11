import { Health, Readiness, toReadiness } from "@/modules/monitoring/domain/health"
import { DatabaseStatusRepository } from "@/modules/monitoring/repositories/database-status.repository"
import { Config } from "@/shared/config/config.service"
import { Injectable } from "@nestjs/common"

// A monitor waits about 30 s; a database that doesn't answer in 3 s counts as down.
const DATABASE_TIMEOUT_MS = 3_000

@Injectable()
export class MonitoringService {
  constructor(
    private readonly config: Config,
    private readonly database: DatabaseStatusRepository,
  ) {}

  health(): Health {
    return {
      status: "ok",
      version: this.config.gitCommitSha || "local",
      uptimeSeconds: Math.floor(process.uptime()),
    }
  }

  async readiness(timeoutMs = DATABASE_TIMEOUT_MS): Promise<Readiness> {
    let timer: NodeJS.Timeout | undefined
    const timeout = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs)
    })
    try {
      return toReadiness(await Promise.race([this.database.isReachable(), timeout]))
    } finally {
      clearTimeout(timer)
    }
  }
}
