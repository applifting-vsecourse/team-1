import { Logger } from "@nestjs/common"
import { sendHeartbeat } from "./heartbeat"

describe("sendHeartbeat", () => {
  const url = "https://uptime.example.com/api/v1/heartbeat/abc"
  let fetchMock: jest.SpyInstance

  beforeEach(() => {
    fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(new Response(null, { status: 200 }))
    jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined)
  })

  afterEach(() => jest.restoreAllMocks())

  it("pings the URL after a successful run", async () => {
    await sendHeartbeat(url, true)

    expect(fetchMock).toHaveBeenCalledWith(url, expect.anything())
  })

  it("pings url/fail after a failed run", async () => {
    await sendHeartbeat(`${url}/`, false)

    expect(fetchMock).toHaveBeenCalledWith(`${url}/fail`, expect.anything())
  })

  it("does nothing without a URL", async () => {
    await sendHeartbeat(undefined, true)
    await sendHeartbeat("", false)

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("keeps the private heartbeat URL out of warnings when fetch fails", async () => {
    const target = "monitor.invalid/heartbeat/private-test-token"
    fetchMock.mockRejectedValueOnce(new TypeError(`Failed to parse URL from ${target}`))

    await sendHeartbeat(target, true)

    expect(Logger.prototype.warn).toHaveBeenCalledTimes(1)
    expect(Logger.prototype.warn).toHaveBeenCalledWith("Heartbeat failed: TypeError")
  })

  it("names a timeout, so it can be told from other failures", async () => {
    // What `AbortSignal.timeout` rejects with (a DOMException, an `Error` outside Jest's realm).
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" })
    fetchMock.mockRejectedValueOnce(timeout)

    await sendHeartbeat(url, true)

    expect(Logger.prototype.warn).toHaveBeenCalledWith("Heartbeat failed: TimeoutError")
  })

  it("doesn't throw when the monitor is unreachable or answers an error", async () => {
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"))
    await expect(sendHeartbeat(url, true)).resolves.toBeUndefined()

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }))
    await expect(sendHeartbeat(url, true)).resolves.toBeUndefined()
  })
})
