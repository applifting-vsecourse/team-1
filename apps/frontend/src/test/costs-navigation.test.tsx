import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"

import { Route } from "@/routes/organizer/_app/events/$eventId/economics/costs"

vi.mock("@/features/events/api/events", () => ({
  eventQueryOptions: (eventId: string) => ({
    queryKey: ["event", eventId],
    queryFn: () => Promise.resolve({ organizationName: "Camp" }),
  }),
}))

const costs = [
  { id: "venue", name: "Venue", item: "Rent" },
  { id: "transport", name: "Transport", item: "Bus" },
]
const overview = {
  participantCount: 20,
  itemCount: 2,
  categories: costs.map(({ id, name, item }) => ({
    id,
    name,
    plan: 1_000,
    paid: 0,
    forecast: 1_000,
    items: [
      {
        id: item,
        name: item,
        calculation: "FIXED",
        amount: 1_000,
        quantity: null,
        participantCount: null,
        plan: 1_000,
        paid: 0,
        forecast: 1_000,
        closed: false,
        saved: 0,
        expenses: [],
      },
    ],
  })),
  categorySummaries: [],
  incomes: [],
  unassignedExpenses: { categoryId: null, paid: 0, expenses: [] },
  estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
  total: { plan: 2_000, paid: 0, forecast: 2_000 },
  result: {
    collected: 0,
    expectedIncome: 0,
    expectedBalance: 0,
    otherIncome: 0,
    costs: 2_000,
    paid: 0,
    remaining: 2_000,
    balance: -2_000,
    overpayments: 0,
  },
}
afterEach(() => vi.restoreAllMocks())

it("resets the category when the event id changes on the costs route", async () => {
  const params = vi.spyOn(Route, "useParams")
  vi.spyOn(Route, "useNavigate").mockReturnValue(vi.fn())
  vi.spyOn(globalThis, "fetch").mockImplementation((request) => {
    const url = request instanceof Request ? request.url : String(request)
    return Promise.resolve(
      Response.json(
        url.endsWith("/cost-categories")
          ? costs.map(({ id, name }) => ({
              id,
              name,
              defaultKey: null,
              usedBy: null,
            }))
          : overview,
      ),
    )
  })
  const RoutePage = Route.options.component!
  function SwitchEvent() {
    const [eventId, setEventId] = useState("e1")
    params.mockReturnValue({ eventId })
    return (
      <>
        <button onClick={() => setEventId("e2")}>Switch event</button>
        <RoutePage />
      </>
    )
  }
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SwitchEvent />
    </QueryClientProvider>,
  )
  const user = userEvent.setup()
  await user.click(await screen.findByRole("combobox", { name: "Category" }))
  await user.click(await screen.findByRole("option", { name: "Venue" }))
  expect(screen.queryByText("Bus")).not.toBeInTheDocument()
  await user.click(screen.getByRole("button", { name: "Switch event" }))
  expect(await screen.findByRole("combobox", { name: "Category" })).toHaveTextContent(/All$/)
  expect(await screen.findAllByText("Bus")).not.toHaveLength(0)
})
