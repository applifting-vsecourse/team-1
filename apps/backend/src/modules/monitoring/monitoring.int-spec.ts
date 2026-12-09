// #1140: status endpoints for the uptime monitor and the container healthcheck.
import { api } from "@/test/integration/test-api"

describe("monitoring (integration)", () => {
  it("GET /health answers without a session with the version and uptime", async () => {
    const response = await fetch(api("/health"))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(body).toEqual({
      status: "ok",
      version: expect.any(String),
      uptimeSeconds: expect.any(Number),
    })
  })

  it("GET /health/ready checks the database", async () => {
    const response = await fetch(api("/health/ready"))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "ok", database: "up" })
  })
})
