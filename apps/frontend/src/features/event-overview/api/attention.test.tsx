import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { attentionQueryOptions } from "@/features/event-overview/api/attention"

const attention = {
  toEvaluateCount: 0,
  substituteCount: 0,
  debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
  changeRequestCount: 0,
  missingDocumentCount: 0,
  nearestDocumentDue: null,
  emailDeliveryIssues: { failed: 0, uncertain: 0 },
  transportOverCapacity: { count: 1, termId: "t1" },
}

describe("attentionQueryOptions", () => {
  afterEach(() => vi.restoreAllMocks())

  it("keeps no counts once the overview is left, so a return never shows stale cards", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify(attention), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    )
    const client = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result, unmount } = renderHook(() => useQuery(attentionQueryOptions("e1")), { wrapper })
    await waitFor(() =>
      expect(result.current.data).toEqual({
        ...attention,
        emailDeliveryIssues: { ...attention.emailDeliveryIssues, returned: 0 },
      }),
    )

    unmount()

    await waitFor(() =>
      expect(client.getQueryData(attentionQueryOptions("e1").queryKey)).toBeUndefined(),
    )
  })
})
