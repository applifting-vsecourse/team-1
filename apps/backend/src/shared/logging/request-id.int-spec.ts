// #1142: every response carries the request's ID, the caller's own when it is safe to log.
import { api } from "@/test/integration/test-api"

describe("request ID (integration)", () => {
  it("returns a new ID when the caller sends none", async () => {
    const response = await fetch(api("/health"))

    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/)
  })

  it("keeps the caller's ID, also on BetterAuth's routes", async () => {
    const own = await fetch(api("/health"), { headers: { "x-request-id": "support-42" } })
    const auth = await fetch(api("/auth/get-session"), { headers: { "x-request-id": "auth-7" } })

    expect(own.headers.get("x-request-id")).toBe("support-42")
    expect(auth.headers.get("x-request-id")).toBe("auth-7")
  })

  it("replaces an ID that isn't safe to log", async () => {
    const response = await fetch(api("/health"), { headers: { "x-request-id": "a b{}" } })

    expect(response.headers.get("x-request-id")).not.toBe("a b{}")
  })
})
