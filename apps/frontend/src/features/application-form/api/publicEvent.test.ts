import { QueryClient } from "@tanstack/react-query"
import { HTTPError, TimeoutError } from "ky"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { publicEventQueryOptions } from "@/features/application-form/api/publicEvent"

const event = {
  name: "Summer camp",
  description: null,
  location: null,
  registrationPaused: false,
  terms: [],
}
const fetchMock = vi.fn<typeof fetch>()

/** A request nobody answers, as while the backend container is being replaced. */
const noAnswer = () => new Promise<Response>(() => undefined)

const loadEvent = () =>
  new QueryClient().ensureQueryData(publicEventQueryOptions("token")).catch((e: unknown) => e)

describe("publicEventQueryOptions", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("loads the event after a timeout and a gateway error", async () => {
    fetchMock
      .mockImplementationOnce(noAnswer)
      .mockResolvedValueOnce(new Response("Bad Gateway", { status: 502 }))
      .mockResolvedValueOnce(Response.json(event))

    const result = loadEvent()
    await vi.advanceTimersByTimeAsync(20_000)

    await expect(result).resolves.toEqual(event)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("gives up after two retries", async () => {
    fetchMock.mockImplementation(noAnswer)

    const result = loadEvent()
    await vi.advanceTimersByTimeAsync(40_000)

    await expect(result).resolves.toBeInstanceOf(TimeoutError)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it.each([404, 429])("doesn't repeat HTTP %i", async (status) => {
    fetchMock.mockResolvedValue(Response.json({ code: "X" }, { status }))

    const result = loadEvent()
    await vi.advanceTimersByTimeAsync(40_000)

    await expect(result).resolves.toBeInstanceOf(HTTPError)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
