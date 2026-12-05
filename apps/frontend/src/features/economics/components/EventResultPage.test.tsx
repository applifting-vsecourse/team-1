import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { currentLanguage } from "@/i18n"
import { formatCzk } from "@/lib/money"

import { costOverviewQueryOptions, type CostOverview } from "@/features/economics/api/costs"

import { EventResultPage } from "./EventResultPage"

const overview: CostOverview = {
  itemCount: 1,
  participantCount: 96,
  categories: [],
  unassignedExpenses: { categoryId: null, paid: 0, expenses: [] },
  total: { plan: 459_600, paid: 215_000, forecast: 459_600 },
  result: {
    collected: 410_000,
    costs: 459_600,
    paid: 215_000,
    remaining: 244_600,
    balance: -49_600,
    overpayments: 5_200,
  },
}

function renderPage(data?: CostOverview) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  if (data) client.setQueryData(costOverviewQueryOptions("e1", currentLanguage()).queryKey, data)
  const onShowCosts = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <EventResultPage
        eventId="e1"
        onShowCosts={onShowCosts}
      />
    </QueryClientProvider>,
  )
  return onShowCosts
}

const amount = (value: number) => formatCzk(value).replace(/^-/, "−").replaceAll("\u00a0", " ")

afterEach(() => vi.restoreAllMocks())

describe("EventResultPage", () => {
  it("shows a signed loss and the cost split", () => {
    renderPage(overview)
    expect(screen.getByRole("radio", { name: "Result" })).toBeChecked()
    expect(screen.getByText(amount(410_000))).toBeInTheDocument()
    expect(screen.getByText(amount(459_600))).toBeInTheDocument()
    expect(screen.getByText(amount(-49_600)).parentElement).toHaveClass("text-status-critical")
    expect(
      screen.getByText(`Paid ${amount(215_000)} · left to pay ${amount(244_600)}`),
    ).toBeInTheDocument()
  })

  it("opens the overpayments explanation from the keyboard", async () => {
    const user = userEvent.setup()
    renderPage(overview)
    const trigger = screen.getByRole("button", { name: "About overpayments" })
    expect(screen.queryByText(/excluded from the result/)).not.toBeInTheDocument()

    await user.tab()
    await user.tab()
    expect(trigger).toHaveFocus()

    expect(trigger).toHaveAccessibleDescription(
      `Overpayments: ${formatCzk(5_200)} · excluded from the result`,
    )
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it("opens the overpayments explanation on mouse hover", async () => {
    const user = userEvent.setup()
    renderPage(overview)
    const trigger = screen.getByRole("button", { name: "About overpayments" })

    await user.hover(trigger)

    expect(trigger).toHaveAccessibleDescription(
      `Overpayments: ${formatCzk(5_200)} · excluded from the result`,
    )
  })

  it("omits the explanation when there are no overpayments", () => {
    renderPage({ ...overview, result: { ...overview.result, overpayments: 0 } })
    expect(screen.queryByRole("button", { name: "About overpayments" })).not.toBeInTheDocument()
  })

  it("opens costs from the empty state and keeps the positive collected balance visible", async () => {
    const onShowCosts = renderPage({
      ...overview,
      itemCount: 0,
      result: { ...overview.result, costs: 0, paid: 0, remaining: 0, balance: 410_000 },
    })
    expect(screen.getByRole("heading", { name: "No costs yet" })).toBeInTheDocument()
    expect(screen.getByText(`+${amount(410_000)}`).parentElement).toHaveClass("text-status-success")
    await userEvent.click(screen.getByRole("button", { name: "Go to Costs" }))
    expect(onShowCosts).toHaveBeenCalledOnce()
  })

  it("keeps the empty state hidden when the only costs are expenses without an item", () => {
    renderPage({ ...overview, itemCount: 0, hasUnassignedExpenses: true })
    expect(screen.queryByRole("heading", { name: "No costs yet" })).not.toBeInTheDocument()
  })

  it("shows loading and allows a retry after failure", async () => {
    let fail: (response: Response) => void = () => undefined
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            fail = resolve
          }),
      )
      .mockResolvedValueOnce(Response.json(overview))
    renderPage()
    expect(screen.getByRole("status")).toBeInTheDocument()
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce())
    fail(Response.json({ code: "FORBIDDEN" }, { status: 403 }))
    expect(await screen.findByRole("alert")).toHaveTextContent("The result could not be loaded.")
    await userEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByText(amount(410_000))).toBeInTheDocument()
  })
})
