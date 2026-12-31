import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { HealthAccessSubtitle } from "@/features/event-overview/components/HealthAccessSubtitle"

const { queryFn } = vi.hoisted(() => ({ queryFn: vi.fn() }))
vi.mock("@/features/event-overview/api/payments", async () => {
  const { overviewKeys } = await import("@/features/event-overview/api/queryKeys")
  return {
    paymentQueryOptions: (id: string) => ({ queryKey: overviewKeys.paymentsOf(id), queryFn }),
  }
})

describe("HealthAccessSubtitle", () => {
  it("drops the name once a refetch is refused", async () => {
    queryFn.mockResolvedValueOnce({ firstName: "Jan", lastName: "Malý", code: "2027001" })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <HealthAccessSubtitle applicationId="a1" />
      </QueryClientProvider>,
    )
    expect(await screen.findByText(/Jan Malý/)).toBeInTheDocument()

    queryFn.mockRejectedValueOnce(new Error("403"))
    await client.refetchQueries()

    await waitFor(() => expect(screen.queryByText(/Jan Malý/)).not.toBeInTheDocument())
  })
})
