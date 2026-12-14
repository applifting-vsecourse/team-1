import { QueryClient } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import { SessionLoadError } from "@/features/auth/lib/session-error"

const getSession = vi.hoisted(() => vi.fn())
vi.mock("@/features/auth/lib/auth-client", () => ({ authClient: { getSession } }))

const user = {
  id: "u1",
  email: "org@example.com",
  name: "Organizer",
  accountType: "ORGANIZER",
  mustSetPassword: false,
  locale: "cs",
}
const gatewayError = { data: null, error: { status: 502, statusText: "" } }

// The route guards load the session with `ensureQueryData`, so that is what is exercised here.
const loadSession = () =>
  new QueryClient().ensureQueryData({ ...authSessionQueryOptions(), retryDelay: 0 })

describe("authSessionQueryOptions", () => {
  beforeEach(() => getSession.mockReset())
  afterEach(() => vi.useRealTimers())

  it("rides out a backend restart", async () => {
    getSession
      .mockResolvedValueOnce(gatewayError)
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ data: { user }, error: null })

    await expect(loadSession()).resolves.toEqual({ user })
    expect(getSession).toHaveBeenCalledTimes(3)
  })

  it("gives up after three retries and reports the status", async () => {
    getSession.mockResolvedValue(gatewayError)

    const error = await loadSession().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(SessionLoadError)
    expect((error as SessionLoadError).message).toBe("Failed to load the session (HTTP 502)")
    expect(getSession).toHaveBeenCalledTimes(4)
  })

  it("does not retry a refusal", async () => {
    getSession.mockResolvedValue({ data: null, error: { status: 403, statusText: "Forbidden" } })

    await expect(loadSession()).rejects.toBeInstanceOf(SessionLoadError)
    expect(getSession).toHaveBeenCalledTimes(1)
  })

  it("waits between the retries", async () => {
    vi.useFakeTimers()
    getSession.mockResolvedValue(gatewayError)

    const result = new QueryClient()
      .ensureQueryData(authSessionQueryOptions())
      .catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(0)
    expect(getSession).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(getSession).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(6000)
    expect(getSession).toHaveBeenCalledTimes(4)
    await expect(result).resolves.toBeInstanceOf(SessionLoadError)
  })

  it("returns no session when signed out", async () => {
    getSession.mockResolvedValue({ data: null, error: null })

    await expect(loadSession()).resolves.toBeNull()
  })
})
