import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { notify } from "@/lib/notify"

import type { CostOverview } from "@/features/economics/api/costs"
import { CostsPage } from "@/features/economics/components/CostsPage"

type Reserve = NonNullable<CostOverview["reserve"]>

const draw = (id: string, amount: number, description: string, costItemId: string | null) => ({
  id,
  amount,
  date: "2026-11-25",
  description,
  fromReserve: true,
  costItemId,
  receipts: [],
})

const reserveOf = (amount: number, draws: Reserve["expenses"] = [], isClosed = false): Reserve => {
  const paid = draws.reduce((sum, { amount: drawn }) => sum + drawn, 0)
  return {
    id: "reserve",
    amount,
    plan: amount,
    paid,
    forecast: isClosed ? paid : Math.max(amount, paid),
    remaining: Math.max(amount - paid, 0),
    overdrawn: Math.max(paid - amount, 0),
    closed: isClosed,
    saved: isClosed ? Math.max(amount - paid, 0) : 0,
    expenses: draws,
  }
}

/** One item „Bus“ planned at 30 000, with the reserve (or without one). */
const overview = (reserve: Reserve | null): CostOverview => {
  const forecast = 30_000 + (reserve?.forecast ?? 0)
  return {
    participantCount: 0,
    itemCount: 1,
    categories: [
      {
        id: "transport",
        name: "Transport",
        plan: 30_000,
        paid: 0,
        forecast: 30_000,
        items: [
          {
            id: "bus",
            name: "Bus",
            calculation: "FIXED",
            amount: 30_000,
            quantity: null,
            participantCount: null,
            plan: 30_000,
            paid: 0,
            forecast: 30_000,
            closed: false,
            saved: 0,
            expenses: [],
          },
        ],
      },
    ],
    categorySummaries: [],
    reserveSummary: null,
    reserve,
    unassignedExpenses: { categoryId: "other", paid: 0, expenses: [] },
    estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
    total: { plan: 30_000 + (reserve?.plan ?? 0), paid: reserve?.paid ?? 0, forecast },
    incomes: [],
    result: {
      otherIncome: 0,
      collected: 0,
      expectedIncome: 0,
      expectedBalance: 0,
      costs: forecast,
      paid: reserve?.paid ?? 0,
      remaining: forecast - (reserve?.paid ?? 0),
      balance: -forecast,
      overpayments: 0,
    },
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })

function renderPage(list: CostOverview) {
  const writes: [string, string, unknown][] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "GET") return json(request.url.endsWith("/cost-categories") ? [] : list)
    const body: unknown = request.body === null ? undefined : await request.clone().json()
    writes.push([
      request.method,
      new URL(request.url).pathname.replace(/^.*\/events\/e1\//, ""),
      body,
    ])
    return json({ id: "x", forecastChange: 2000 })
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CostsPage
        onShowIncome={vi.fn()}
        eventId="e1"
        onShowResult={vi.fn()}
        onShowScenarios={vi.fn()}
      />
    </QueryClientProvider>,
  )
  return writes
}

const text = (element: HTMLElement) => element.textContent.replaceAll("\u00a0", " ")

const width = window.innerWidth

afterEach(async () => {
  vi.restoreAllMocks()
  window.innerWidth = width
  await i18n.changeLanguage("en")
})

describe("CostsPage · budget reserve", () => {
  it("shows the reserve outside the categories with what is left", async () => {
    renderPage(overview(reserveOf(20_000, [draw("d1", 6000, "First aid", null)])))

    const table = within(await screen.findByRole("table"))
    expect(table.getByRole("rowheader", { name: "Outside categories" })).toBeVisible()
    const row = table.getByRole("row", { name: /^Budget reserve/ })
    expect(text(row)).toContain("Fixed amount")
    expect(text(row)).toContain("CZK 20,000")
    expect(text(row)).toContain("CZK 6,000")
    expect(text(row)).toContain("Left: CZK 14,000")
  })

  it("marks an overdrawn reserve in red with by how much", async () => {
    renderPage(overview(reserveOf(20_000, [draw("d1", 24_750, "Repairs", null)])))

    const table = within(await screen.findByRole("table"))
    expect(table.getByText("Overdrawn: CZK 4,750")).toBeVisible()
    expect(table.queryByText(/^Left:/)).not.toBeInTheDocument()
    const meter = table.getAllByRole("meter", { name: "Budget consumption" }).at(-1)!
    expect(meter.classList.contains("[&_[data-slot=progress-indicator]]:bg-field-error")).toBe(true)
  })

  it("lists the draws with their item when it is opened", async () => {
    const user = userEvent.setup()
    renderPage(
      overview(
        reserveOf(20_000, [
          draw("d1", 1250, "First aid", null),
          draw("d2", 4750, "Longer route", "bus"),
        ]),
      ),
    )

    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Show expenses: Budget reserve" }))

    expect(table.getByText("First aid")).toBeVisible()
    expect(table.getByText("No cost item")).toBeVisible()
    expect(table.getByText("Longer route")).toBeVisible()
    expect(table.getByText("For item: Bus")).toBeVisible()
  })

  it("adds the reserve from the toolbar", async () => {
    const user = userEvent.setup()
    const writes = renderPage(overview(null))

    await user.click(await screen.findByRole("button", { name: "Add reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Add reserve" }))
    await user.type(dialog.getByLabelText("Reserve amount (CZK) *"), "20000")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(writes).toEqual([["PUT", "economics/reserve", { amount: 20_000 }]]))
  })

  it("refuses an amount above the limit before sending it", async () => {
    const user = userEvent.setup()
    const writes = renderPage(overview(null))

    await user.click(await screen.findByRole("button", { name: "Add reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Add reserve" }))
    await user.type(dialog.getByLabelText("Reserve amount (CZK) *"), "100000001")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    expect(await dialog.findByText("The amount can be at most CZK 100,000,000.")).toBeVisible()
    expect(writes).toEqual([])
  })

  it("changes the amount of an existing reserve", async () => {
    const user = userEvent.setup()
    const writes = renderPage(overview(reserveOf(20_000)))

    await user.click(await screen.findByRole("button", { name: "Edit reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit reserve" }))
    const field = dialog.getByLabelText("Reserve amount (CZK) *")
    expect(field).toHaveValue("20,000")
    await user.clear(field)
    await user.type(field, "25000")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(writes).toEqual([["PUT", "economics/reserve", { amount: 25_000 }]]))
  })

  it("closes the reserve and says what it did to the costs", async () => {
    const user = userEvent.setup()
    const success = vi.spyOn(notify, "success")
    const writes = renderPage(overview(reserveOf(20_000, [draw("d1", 6000, "First aid", null)])))

    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
    await user.click(
      await screen.findByRole("menuitem", { name: "Close reserve" }, { timeout: 5000 }),
    )

    await waitFor(() => expect(writes).toEqual([["POST", "economics/reserve/close", undefined]]), {
      timeout: 5000,
    })
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Reserve closed · Event costs −CZK\u00a014,000"),
    )
  })

  it("offers to reopen a closed reserve and takes no new draw", async () => {
    const user = userEvent.setup()
    renderPage(overview(reserveOf(20_000, [draw("d1", 6000, "First aid", null)], true)))

    const table = within(await screen.findByRole("table"))
    expect(table.getByText("Closed")).toBeVisible()
    expect(table.queryByRole("button", { name: "Record expense: Budget reserve" })).toBeNull()
    expect(table.getByText("Saved: CZK 14,000")).toBeVisible()
    await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
    expect(await screen.findByRole("menuitem", { name: "Reopen reserve" })).toBeVisible()
    expect(screen.queryByRole("menuitem", { name: "Edit reserve" })).toBeNull()
  })

  it("lists the reserve on a phone like an item", async () => {
    window.innerWidth = 360
    renderPage(overview(reserveOf(20_000, [draw("d1", 6000, "First aid", null)])))

    const group = await screen.findByRole("group", { name: "Costs" })
    expect(within(group).getByRole("heading", { name: "Outside categories" })).toBeVisible()
    expect(within(group).getByText("Budget reserve")).toBeVisible()
    expect(within(group).getByText("Left: CZK 14,000")).toBeVisible()
  })
})

describe("CostsPage · expense from the reserve", () => {
  const open = async (list: CostOverview, name: string) => {
    const user = userEvent.setup()
    const writes = renderPage(list)
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name }))
    return {
      user,
      writes,
      dialog: within(await screen.findByRole("dialog", { name: "Record expense" })),
    }
  }

  it("ticks the reserve from the „+“ of the reserve and shows what is left", async () => {
    const { dialog } = await open(
      overview(reserveOf(20_000, [draw("d1", 6000, "First aid", null)])),
      "Record expense: Budget reserve",
    )

    expect(dialog.getByRole("checkbox", { name: "Pay from the budget reserve" })).toBeChecked()
    expect(dialog.getByText(/Counted only in the reserve, not in the item\./)).toBeVisible()
    expect(dialog.getByText(/Left in the reserve: CZK 14,000/)).toBeVisible()
    expect(dialog.queryByText(/will be overdrawn/)).toBeNull()
  })

  it("warns that the reserve will be overdrawn, and still saves the expense", async () => {
    const { user, writes, dialog } = await open(
      overview(reserveOf(20_000, [draw("d1", 6000, "First aid", null)])),
      "Record expense: Budget reserve",
    )

    await user.type(dialog.getByLabelText("Amount (CZK) *"), "16000")

    expect(await dialog.findByText("The reserve will be overdrawn by CZK 2,000.")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Record expense" }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toEqual([
      "POST",
      "expenses",
      expect.objectContaining({ amount: 16_000, fromReserve: true }),
    ])
  })

  it("starts unticked from an item and sends the item with the draw", async () => {
    const { user, writes, dialog } = await open(overview(reserveOf(20_000)), "Record expense: Bus")

    const box = dialog.getByRole("checkbox", { name: "Pay from the budget reserve" })
    expect(box).not.toBeChecked()
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "4750")
    await user.click(box)
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toEqual([
      "POST",
      "cost-items/bus/expenses",
      expect.objectContaining({ amount: 4750, fromReserve: true }),
    ])
  })

  it("has no choice without a reserve and sends the request as before", async () => {
    const { user, writes, dialog } = await open(overview(null), "Record expense: Bus")

    expect(dialog.queryByRole("checkbox", { name: "Pay from the budget reserve" })).toBeNull()
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "100")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]![2]).not.toHaveProperty("fromReserve")
  })

  it("has no choice once the reserve is closed", async () => {
    const { dialog } = await open(overview(reserveOf(20_000, [], true)), "Record expense: Bus")

    expect(dialog.queryByRole("checkbox", { name: "Pay from the budget reserve" })).toBeNull()
  })
})
