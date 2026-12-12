import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { currentLanguage, i18n } from "@/i18n"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { costOverviewQueryOptions, type CostOverview } from "@/features/economics/api/costs"

import { EventResultPage } from "./EventResultPage"

const overview: CostOverview = {
  itemCount: 1,
  participantCount: 96,
  categories: [],
  categorySummaries: [],
  unassignedExpenses: { categoryId: null, paid: 0, expenses: [] },
  total: { plan: 459_600, paid: 215_000, forecast: 459_600 },
  estimate: { averagePrice: 5200, priceSource: "PARTICIPATIONS", capacity: 120 },
  incomes: [],
  result: {
    collected: 410_000,
    expectedIncome: 499_200,
    expectedBalance: 39_600,
    otherIncome: 0,
    costs: 459_600,
    paid: 215_000,
    remaining: 244_600,
    balance: -49_600,
    overpayments: 5_200,
  },
}

const grant = {
  id: "i1",
  name: "Municipal grant",
  amount: 20_000,
  date: "2026-11-15",
  kind: "OTHER" as const,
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
        onShowScenarios={vi.fn()}
      />
    </QueryClientProvider>,
  )
  return onShowCosts
}

const amount = (value: number) => formatCzk(value).replace(/^-/, "−").replaceAll("\u00a0", " ")

afterEach(async () => {
  vi.restoreAllMocks()
  await i18n.changeLanguage("en")
})

describe("EventResultPage", () => {
  it("labels the break-even point as a participant count in Czech", async () => {
    await i18n.changeLanguage("cs")
    renderPage(overview)
    expect(screen.getByRole("heading", { name: "Bod zvratu (účastníků): 89" })).toBeInTheDocument()
  })

  it("shows a signed loss and the cost split", () => {
    renderPage(overview)
    expect(screen.getByRole("radio", { name: "Result" })).toBeChecked()
    expect(screen.getByText(amount(410_000))).toBeInTheDocument()
    expect(screen.getByText(amount(459_600))).toBeInTheDocument()
    expect(screen.getByText(amount(-49_600)).parentElement).toHaveClass("text-status-critical")
    expect(
      screen.getByText(`Paid ${amount(215_000)} · plan ${amount(244_600)}`),
    ).toBeInTheDocument()
  })

  it("switches between actual and expected amounts with the same costs and other income", async () => {
    const user = userEvent.setup()
    renderPage({
      ...overview,
      incomes: [grant],
      result: {
        ...overview.result,
        otherIncome: 20_000,
        balance: -29_600,
        expectedBalance: 59_600,
      },
    })
    const picker = screen.getByRole("combobox", { name: "Amounts" })
    expect(picker).toHaveTextContent("Actually paid")
    expect(screen.getByText(amount(-29_600))).toBeInTheDocument()

    await user.click(picker)
    await user.click(screen.getByRole("option", { name: "Expected" }))
    expect(picker).toHaveTextContent("Expected")
    expect(screen.getByText("Expected income")).toBeInTheDocument()
    expect(screen.getByText(amount(499_200))).toBeInTheDocument()
    expect(screen.getByText(`+${amount(59_600)}`)).toBeInTheDocument()
    expect(screen.getByText(amount(459_600))).toBeInTheDocument()
    expect(screen.getByText(`Other income ${amount(20_000)}`)).toBeInTheDocument()

    await user.click(picker)
    await user.click(screen.getByRole("option", { name: "Actually paid" }))
    expect(screen.getByText(amount(-29_600))).toBeInTheDocument()
  })

  it("opens the overpayments explanation from the keyboard", async () => {
    const user = userEvent.setup()
    renderPage(overview)
    const trigger = screen.getByRole("button", { name: "About overpayments" })
    expect(screen.queryByText(/excluded from the result/)).not.toBeInTheDocument()

    await user.tab()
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

  it("shows every category with its amount and the paid and remaining part as text", () => {
    renderPage({
      ...overview,
      categorySummaries: [
        { id: "venue", name: "Venue", forecast: 180_000, paid: 90_000 },
        { id: "other", name: "Other", forecast: 960, paid: 0 },
      ],
    })
    expect(screen.getByRole("heading", { name: "Costs by category" })).toBeInTheDocument()
    const rows = screen.getAllByRole("listitem")
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent(`Venue${amount(180_000)}`)
    expect(rows[0]).toHaveTextContent(`Paid: ${amount(90_000)} · Plan: ${amount(90_000)}`)
    expect(rows[1]).toHaveTextContent(`Paid: ${amount(0)} · Plan: ${amount(960)}`)
  })

  it("opens costs from the empty state and keeps the positive collected balance visible", async () => {
    const onShowCosts = renderPage({
      ...overview,
      itemCount: 0,
      result: { ...overview.result, costs: 0, paid: 0, remaining: 0, balance: 410_000 },
    })
    expect(screen.getByRole("heading", { name: "No costs yet" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Costs by category" })).not.toBeInTheDocument()
    expect(screen.getByText(`+${amount(410_000)}`).parentElement).toHaveClass("text-status-success")
    await userEvent.click(screen.getByRole("button", { name: "Go to Costs" }))
    expect(onShowCosts).toHaveBeenCalledOnce()
  })

  it("keeps the empty state hidden when the only costs are expenses without an item", () => {
    renderPage({ ...overview, itemCount: 0, hasUnassignedExpenses: true })
    expect(screen.queryByRole("heading", { name: "No costs yet" })).not.toBeInTheDocument()
  })

  it.each([
    [96, 120, 5200, ["Break-even point (participants): 89", "Margin: 7"]],
    [70, 120, 5200, ["Break-even point (participants): 89", "Short by: 19"]],
    [70, 0, 5200, ["Break-even point (participants): 89", "Short by: 19"]],
    [70, 80, 5200, ["Break-even point (participants): 89 is above the capacity of 80."]],
    [
      70,
      80,
      0,
      [`At the price of ${amount(0)} the event never pays for itself, whatever the number.`],
    ],
  ])(
    "shows the break-even point (%i, capacity %i, price %i)",
    (participantCount, capacity, price, texts) => {
      renderPage({
        ...overview,
        participantCount,
        estimate: { averagePrice: price, priceSource: "PARTICIPATIONS", capacity },
      })
      for (const text of texts) expect(screen.getByText(text)).toBeInTheDocument()
      expect(
        screen.getByText("Estimate from confirmed participations and the average price"),
      ).toBeInTheDocument()
      // Every shown count says how it came out, the one above the capacity too; „never“ has none.
      expect(screen.queryAllByText(/^Revenue:/)).toHaveLength(
        texts[0]?.startsWith("Break-even point") ? 1 : 0,
      )
    },
  )

  it("explains a break-even point above the capacity too", () => {
    renderPage({
      ...overview,
      participantCount: 70,
      estimate: { averagePrice: 5200, priceSource: "PARTICIPATIONS", capacity: 80 },
    })

    expect(
      screen.getByText(`Revenue: 89 × ${amount(5200)} = ${amount(462_800)}`),
    ).toBeInTheDocument()
    expect(screen.getByText(/^Costs at this count:/)).toBeInTheDocument()
  })

  it("estimates from the term prices before any participation, without a margin", () => {
    renderPage({
      ...overview,
      participantCount: 0,
      estimate: { averagePrice: 4900, priceSource: "TERMS", capacity: 120 },
    })
    expect(
      screen.getByRole("heading", { name: "Break-even point (participants): 94" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Estimate from the average term price")).toBeInTheDocument()
    expect(
      screen.getByText(`Revenue: 94 × ${amount(4900)} = ${amount(460_600)}`),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Margin|Short by/)).not.toBeInTheDocument()
  })

  it("keeps the price in the basis when there is nothing to cover", () => {
    renderPage({ ...overview, total: { plan: 0, paid: 0, forecast: 0 } })

    expect(
      screen.getByRole("heading", { name: "Break-even point (participants): 0" }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/^Revenue:/)).not.toBeInTheDocument()
    expect(
      screen.getByText(
        `Estimate from confirmed participations and the average price ${amount(5200)}`,
      ),
    ).toBeInTheDocument()
  })

  it("explains the break-even point with the costs at that very count", () => {
    const food = {
      id: "food",
      name: "Food",
      calculation: "PER_PARTICIPANT" as const,
      amount: 1_000,
      quantity: null,
      participantCount: 96,
      plan: 96_000,
      paid: 0,
      forecast: 96_000,
      closed: false,
      saved: 0,
      expenses: [],
    }
    renderPage({
      ...overview,
      categories: [
        { id: "food", name: "Food", plan: 96_000, paid: 0, forecast: 96_000, items: [food] },
      ],
    })

    // 459 600 − 96 000 fixed, then 1 000 for each participant: 87 × 5 200 covers 450 600.
    expect(
      screen.getByRole("heading", { name: "Break-even point (participants): 87" }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(`Revenue: 87 × ${amount(5200)} = ${amount(452_400)}`),
    ).toBeInTheDocument()
    expect(screen.getByText(`Costs at this count: ${amount(450_600)}`)).toBeInTheDocument()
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

  it("counts the other income into the break-even point and shows it apart from collected", () => {
    renderPage({
      ...overview,
      incomes: [grant],
      result: { ...overview.result, otherIncome: 20_000 },
    })
    expect(screen.getByText(amount(410_000))).toBeInTheDocument()
    expect(screen.getByText(`Other income ${amount(20_000)}`)).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "Break-even point (participants): 85" }),
    ).toBeInTheDocument()
  })

  it("lists the incomes with their total and leaves a cancellation fee without actions", () => {
    renderPage({
      ...overview,
      incomes: [grant, { ...grant, id: "i2", name: "Fees", kind: "CANCELLATION_FEE" }],
      result: { ...overview.result, otherIncome: 40_000 },
    })
    const rows = screen.getAllByRole("listitem")
    expect(rows[0]).toHaveTextContent(formatDate(grant.date))
    expect(rows[0]).toHaveTextContent(`Municipal grant${formatDate(grant.date)}${amount(20_000)}`)
    expect(rows[1]).toHaveTextContent("Fees")
    expect(screen.getByText("Total other income").parentElement).toHaveTextContent(amount(40_000))
    expect(
      screen.getByRole("button", { name: "Edit income item: Municipal grant" }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /income: Fees/ })).not.toBeInTheDocument()
  })

  it("offers the first income also on an event without costs, without a total", () => {
    renderPage({ ...overview, itemCount: 0 })
    expect(screen.getByRole("heading", { name: "Other income" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add income item" })).toBeInTheDocument()
    expect(screen.queryByText("Total other income")).not.toBeInTheDocument()
    expect(screen.queryByText(/^Other income \d/)).not.toBeInTheDocument()
  })
})
