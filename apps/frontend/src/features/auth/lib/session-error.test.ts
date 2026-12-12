import { describe, expect, it } from "vitest"

import { isPassingSessionError, SessionLoadError } from "@/features/auth/lib/session-error"

describe("SessionLoadError", () => {
  it("keeps the status in the message when the server sent none", () => {
    const error = new SessionLoadError(502)
    expect(error.status).toBe(502)
    expect(error.message).toBe("Failed to load the session (HTTP 502)")
  })

  it("adds the status to the server's message", () => {
    expect(new SessionLoadError(500, "Internal error").message).toBe("Internal error (HTTP 500)")
  })
})

describe("isPassingSessionError", () => {
  it.each([500, 502, 503, 504, 404, 408])("retries HTTP %i", (status) => {
    expect(isPassingSessionError(new SessionLoadError(status))).toBe(true)
  })

  it.each([400, 401, 403, 429])("does not retry HTTP %i", (status) => {
    expect(isPassingSessionError(new SessionLoadError(status))).toBe(false)
  })

  it("retries a request that got no answer", () => {
    expect(isPassingSessionError(new TypeError("Failed to fetch"))).toBe(true)
  })

  it("does not retry an unexpected session payload", () => {
    expect(isPassingSessionError(new Error("Invalid session user"))).toBe(false)
  })
})
