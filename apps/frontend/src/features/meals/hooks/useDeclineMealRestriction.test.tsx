import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useDeclineMealRestriction } from "@/features/meals/hooks/useDeclineMealRestriction"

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
        options: [],
        selectedOptionIds: [],
        allergies: null,
        specialRequest: null,
        noRestrictions: true,
        editable: true,
      }),
  })
})

describe("useDeclineMealRestriction", () => {
  it("saves „no restriction“ without opening the form", async () => {
    const client = new QueryClient()
    const { result } = renderHook(() => useDeclineMealRestriction("a1"), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })

    await result.current()

    expect(put).toHaveBeenCalledOnce()
    expect(put.mock.calls[0]?.[1]).toEqual({
      json: { optionIds: [], allergies: "", specialRequest: "", noRestrictions: true },
    })
  })
})
