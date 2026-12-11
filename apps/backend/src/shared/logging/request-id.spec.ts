import type { Request, Response } from "express"
import { requestIdMiddleware, resolveRequestId } from "./request-id"

const setTag = jest.fn()
jest.mock("@sentry/nestjs", () => ({ getIsolationScope: (): object => ({ setTag }) }))

describe("resolveRequestId", () => {
  const generate = (): string => "generated"

  it("keeps the caller's ID when it is safe to log", () => {
    expect(resolveRequestId("abc-123_X.y:z", generate)).toBe("abc-123_X.y:z")
  })

  it("generates one when it is missing, repeated, too long or unsafe", () => {
    expect(resolveRequestId(undefined, generate)).toBe("generated")
    expect(resolveRequestId("", generate)).toBe("generated")
    expect(resolveRequestId(["a", "b"], generate)).toBe("generated")
    expect(resolveRequestId("a".repeat(129), generate)).toBe("generated")
    expect(resolveRequestId('x\n{"level":60}', generate)).toBe("generated")
  })

  it("generates a UUID by default", () => {
    expect(resolveRequestId(undefined)).toMatch(/^[0-9a-f-]{36}$/)
  })
})

describe("requestIdMiddleware", () => {
  it("sets the ID on the request, the response header and the Sentry scope", () => {
    const request = { headers: { "x-request-id": "abc-1" } } as unknown as Request
    const setHeader = jest.fn()
    const next = jest.fn()

    requestIdMiddleware(request, { setHeader } as unknown as Response, next)

    expect((request as Request & { id: string }).id).toBe("abc-1")
    expect(setHeader).toHaveBeenCalledWith("x-request-id", "abc-1")
    expect(setTag).toHaveBeenCalledWith("request_id", "abc-1")
    expect(next).toHaveBeenCalled()
  })
})
