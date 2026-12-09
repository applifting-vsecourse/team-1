import { sendHeartbeat } from "@/core/heartbeat/heartbeat"
import { WaitlistExpiryScheduler } from "@/modules/applications/services/waitlist-expiry.scheduler"
import { WaitlistExpiryService } from "@/modules/applications/services/waitlist-expiry.service"
import { Config } from "@/shared/config/config.service"
import { Logger } from "@nestjs/common"

jest.mock("@/core/heartbeat/heartbeat", () => ({ sendHeartbeat: jest.fn() }))

describe("WaitlistExpiryScheduler heartbeat (#1140)", () => {
  const url = "https://uptime.example.com/api/v1/heartbeat/abc"
  let cancelExpired: jest.Mock
  let scheduler: WaitlistExpiryScheduler

  beforeEach(() => {
    jest.useFakeTimers()
    jest.mocked(sendHeartbeat).mockReset()
    jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined)
    cancelExpired = jest.fn().mockResolvedValue({ cancelled: 0, failed: 0 })
    scheduler = new WaitlistExpiryScheduler(
      { cancelExpired } as unknown as WaitlistExpiryService,
      { waitlistExpiryIntervalMs: 3_600_000, waitlistExpiryHeartbeatUrl: url } as Config,
    )
  })

  afterEach(() => {
    scheduler.onApplicationShutdown()
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it("reports a successful run", async () => {
    scheduler.onApplicationBootstrap()
    await jest.advanceTimersByTimeAsync(5_000)

    expect(sendHeartbeat).toHaveBeenCalledWith(url, true)
  })

  it("reports a run that couldn't cancel every application as failed", async () => {
    cancelExpired.mockResolvedValue({ cancelled: 2, failed: 1 })

    scheduler.onApplicationBootstrap()
    await jest.advanceTimersByTimeAsync(5_000)

    expect(sendHeartbeat).toHaveBeenCalledWith(url, false)
  })

  it("reports a failed run", async () => {
    cancelExpired.mockRejectedValue(new Error("db down"))

    scheduler.onApplicationBootstrap()
    await jest.advanceTimersByTimeAsync(5_000)

    expect(sendHeartbeat).toHaveBeenCalledWith(url, false)
  })
})
