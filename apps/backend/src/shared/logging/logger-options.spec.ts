import type { IncomingMessage, ServerResponse } from "node:http"
import { isHealthCheck, loggerOptions, serializeRequest, serializeResponse } from "./logger-options"

describe("loggerOptions", () => {
  it("logs JSON in production and readable lines elsewhere", () => {
    const pinoHttp = (env: Record<string, string>): Record<string, unknown> =>
      loggerOptions(env).pinoHttp as Record<string, unknown>

    expect(pinoHttp({ NODE_ENV: "production" }).transport).toBeUndefined()
    expect(pinoHttp({ NODE_ENV: "development" }).transport).toMatchObject({ target: "pino-pretty" })
    expect(pinoHttp({ LOG_LEVEL: "debug" }).level).toBe("debug")
  })
})

describe("serializeRequest", () => {
  it("logs no headers, cookies, body or query string", () => {
    const request = {
      id: "req-1",
      method: "POST",
      url: "/api/participant/magic-link?token=secret&email=eva@example.cz",
      headers: { cookie: "better-auth.session_token=s", authorization: "Bearer x" },
      body: { allergies: "peanuts" },
    } as unknown as IncomingMessage

    expect(serializeRequest(request)).toEqual({
      id: "req-1",
      method: "POST",
      url: "/api/participant/magic-link",
    })
  })

  it("hides the access token of an application in the path", () => {
    const request = {
      id: "req-2",
      method: "GET",
      url: "/api/public/applications/secret-access-token",
    } as unknown as IncomingMessage

    expect(serializeRequest(request)).toEqual({
      id: "req-2",
      method: "GET",
      url: "/api/public/applications/[token]",
    })
  })

  it("logs only the status of a response, not its headers (set-cookie)", () => {
    const response = { statusCode: 200, getHeaders: (): object => ({ "set-cookie": "s" }) }

    expect(serializeResponse(response as unknown as ServerResponse)).toEqual({ statusCode: 200 })
  })
})

describe("isHealthCheck", () => {
  it("matches the monitor's endpoints only", () => {
    expect(isHealthCheck("/api/health")).toBe(true)
    expect(isHealthCheck("/api/health/ready")).toBe(true)
    expect(isHealthCheck("/api/health?x=1")).toBe(true)
    expect(isHealthCheck("/api/healthcare")).toBe(false)
    expect(isHealthCheck("/api/participant/applications/1/health")).toBe(false)
    expect(isHealthCheck(undefined)).toBe(false)
  })
})
