import { sendHeartbeat } from "@/core/heartbeat/heartbeat"
import { Config } from "@/shared/config/config.service"
import { Logger } from "@nestjs/common"
import * as Sentry from "@sentry/nestjs"
import { BackupCommandError, backUpDatabase } from "./database-backup"
import { DatabaseBackupScheduler } from "./database-backup.scheduler"

jest.mock("@/core/heartbeat/heartbeat", () => ({ sendHeartbeat: jest.fn() }))
jest.mock("@sentry/nestjs", () => ({ captureException: jest.fn() }))
jest.mock("./database-backup", () => ({
  ...jest.requireActual<object>("./database-backup"),
  backUpDatabase: jest.fn(),
}))

const config = {
  backupPassphrase: "secret",
  backupS3Endpoint: "https://s3.eu-central-003.backblazeb2.com",
  backupS3Bucket: "zalohy",
  backupS3AccessKeyId: "id",
  backupS3SecretAccessKey: "key",
  backupHeartbeatUrl: "https://uptime.example.com/abc",
} as Config
const originalUrl = process.env.DATABASE_URL

describe("DatabaseBackupScheduler", () => {
  let scheduler: DatabaseBackupScheduler
  const start = (settings: Config): void => {
    scheduler = new DatabaseBackupScheduler(settings)
    scheduler.onApplicationBootstrap()
  }

  beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()
    process.env.DATABASE_URL = "postgresql://u:p@db/togena"
    jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined)
    jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined)
    jest.mocked(backUpDatabase).mockResolvedValue("recent/x")
  })

  afterEach(() => {
    scheduler.onApplicationShutdown()
    process.env.DATABASE_URL = originalUrl
    jest.useRealTimers()
  })

  it("backs up a minute after the start and then every 30 minutes", async () => {
    start(config)
    await jest.advanceTimersByTimeAsync(60_000)
    expect(backUpDatabase).toHaveBeenCalledTimes(1)
    expect(sendHeartbeat).toHaveBeenCalledWith(config.backupHeartbeatUrl, true)

    await jest.advanceTimersByTimeAsync(60 * 60_000)
    expect(backUpDatabase).toHaveBeenCalledTimes(3)
  })

  it("does nothing without settings", async () => {
    start({
      backupPassphrase: "",
      backupS3Endpoint: "",
      backupS3Bucket: "",
      backupS3AccessKeyId: "",
      backupS3SecretAccessKey: "",
    } as Config)
    await jest.advanceTimersByTimeAsync(60 * 60_000)

    expect(backUpDatabase).not.toHaveBeenCalled()
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })

  it("reports half-filled settings instead of staying quietly off", () => {
    start({ ...config, backupS3Bucket: "" } as Config)

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
  })

  it("reports a failure and tries again next time", async () => {
    const error = new BackupCommandError("pg_dump", 1, "host db")
    jest.mocked(backUpDatabase).mockRejectedValueOnce(error)
    start(config)

    await jest.advanceTimersByTimeAsync(60_000)
    expect(Sentry.captureException).toHaveBeenCalledWith(error)
    expect(sendHeartbeat).toHaveBeenCalledWith(config.backupHeartbeatUrl, false)

    await jest.advanceTimersByTimeAsync(30 * 60_000)
    expect(sendHeartbeat).toHaveBeenLastCalledWith(config.backupHeartbeatUrl, true)
  })
})
