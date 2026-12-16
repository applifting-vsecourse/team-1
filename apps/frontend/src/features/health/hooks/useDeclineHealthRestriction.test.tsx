import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useDeclineHealthRestriction } from "@/features/health/hooks/useDeclineHealthRestriction"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { put },
}))

beforeEach(() => {
  vi.clearAllMocks()
  put.mockReturnValue({
    json: () =>
      Promise.resolve({
        applicationId: "a1",
        eventName: "Camp",
        firstName: "Eva",
        lastName: "Malá",
        note: null,
        editable: true,
        noRestriction: true,
        consentAt: null,
        pendingRequest: null,
      }),
  })
})

describe("useDeclineHealthRestriction", () => {
  it("saves „no restriction“ without a note or consent and without opening the form", async () => {
    const client = new QueryClient()
    const { result } = renderHook(() => useDeclineHealthRestriction("a1"), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })

    await result.current()

    expect(put).toHaveBeenCalledOnce()
    expect(put.mock.calls[0]?.[1]).toEqual({
      json: { note: "", consent: false, noRestriction: true },
    })
  })
})
