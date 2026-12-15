import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { eventOverviewKeys } from "@/lib/queryKeys"

import { useAssignTermTransport } from "@/features/transport/hooks/useAssignTermTransport"

vi.mock("@/features/transport/api/transport", () => ({
  assignTermTransport: vi.fn().mockResolvedValue({}),
}))

describe("useAssignTermTransport", () => {
  it("drops the cached overview card counts, so the card cannot show the old count", async () => {
    const client = new QueryClient()
    client.setQueryData(eventOverviewKeys.attention("e1"), { transportOverCapacity: { count: 1 } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useAssignTermTransport("e1", "t1", vi.fn()), { wrapper })

    result.current.mutate({ applicationIds: ["a1"], transportId: "r1" })

    await waitFor(() =>
      expect(client.getQueryData(eventOverviewKeys.attention("e1"))).toBeUndefined(),
    )
  })
})
