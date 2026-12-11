import { DatabaseStatusRepository } from "@/modules/monitoring/repositories/database-status.repository"
import { MonitoringService } from "@/modules/monitoring/services/monitoring.service"
import { Config } from "@/shared/config/config.service"

describe("MonitoringService", () => {
  let isReachable: jest.Mock
  const service = (sha?: string): MonitoringService =>
    new MonitoringService(
      { gitCommitSha: sha } as Config,
      { isReachable } as unknown as DatabaseStatusRepository,
    )

  beforeEach(() => {
    isReachable = jest.fn().mockResolvedValue(true)
  })

  it("reports the deployed commit as the version", () => {
    expect(service("abc123").health()).toMatchObject({ status: "ok", version: "abc123" })
    expect(service().health().version).toBe("local")
  })

  it("is ready when the database answers", async () => {
    await expect(service().readiness()).resolves.toEqual({ status: "ok", database: "up" })
  })

  it("is not ready when the database fails", async () => {
    isReachable.mockResolvedValue(false)

    await expect(service().readiness()).resolves.toEqual({ status: "error", database: "down" })
  })

  it("is not ready when the database doesn't answer in time", async () => {
    isReachable.mockReturnValue(new Promise(() => undefined))

    await expect(service().readiness(10)).resolves.toEqual({ status: "error", database: "down" })
  })
})
