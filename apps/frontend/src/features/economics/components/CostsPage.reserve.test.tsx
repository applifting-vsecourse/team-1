import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { notify } from "@/lib/notify"

import type { CostOverview, Reserve } from "@/features/economics/api/costs"
import { CostsPage } from "@/features/economics/components/CostsPage"
import { draw, reserveOf } from "@/features/economics/lib/reserve.fixture"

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

type DraftLookup = { id: string | null; expectedId: string }

function renderPage(
  list: CostOverview | (() => Promise<CostOverview>),
  onWrite?: (request: Request) => Response,
  findDraft?: (key: string) => DraftLookup | Promise<DraftLookup>,
) {
  const writes: [string, string, unknown][] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    const key = request.url.split("/expense-drafts/")[1]
    if (key) return json((await findDraft?.(key)) ?? { id: null, expectedId: "unrecorded" })
    if (request.method === "GET") {
      if (request.url.endsWith("/cost-categories")) return json([])
      return json(typeof list === "function" ? await list() : list)
    }
    const body: unknown =
      request.body === null
        ? undefined
        : request.headers.get("Content-Type")?.startsWith("multipart/form-data")
          ? JSON.parse(
              /name="payload"\s+(\{[^\r\n]+\})/.exec(await request.clone().text())?.[1] ?? "null",
            )
          : await request.clone().json()
    writes.push([
      request.method,
      new URL(request.url).pathname.replace(/^.*\/events\/e1\//, ""),
      body,
    ])
    return onWrite?.(request) ?? json({ id: "x", forecastChange: 2000 })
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

  it("adds the reserve from the toolbar menu even before the first item", async () => {
    const user = userEvent.setup()
    const writes = renderPage({ ...overview(null), categories: [], itemCount: 0 })

    expect(await screen.findByRole("heading", { name: "No costs yet" })).toBeVisible()
    await user.click(screen.getByRole("button", { name: "More actions" }))
    await user.click(await screen.findByRole("menuitem", { name: "Add reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Add reserve" }))
    await user.type(dialog.getByLabelText("Reserve amount (CZK) *"), "20000")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(writes).toEqual([["PUT", "economics/reserve", { amount: 20_000 }]]))
  })

  it("shows a newly added reserve even when a category had been selected", async () => {
    const user = userEvent.setup()
    const list = overview(null)
    renderPage(list, () => {
      Object.assign(list, overview(reserveOf(0)))
      return json({ id: "reserve" })
    })
    await user.click(await screen.findByRole("combobox", { name: "Category" }))
    await user.click(await screen.findByRole("option", { name: "Transport" }))
    await user.click(screen.getByRole("button", { name: "More actions" }))
    await user.click(await screen.findByRole("menuitem", { name: "Add reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Add reserve" }))
    await user.type(dialog.getByLabelText("Reserve amount (CZK) *"), "0")
    await user.click(dialog.getByRole("button", { name: "Save" }))
    expect(await screen.findByRole("rowheader", { name: "Outside categories" })).toBeVisible()
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("All")
  })

  const openAddReserve = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole("button", { name: "More actions" }))
    await user.click(await screen.findByRole("menuitem", { name: "Add reserve" }))
    return within(await screen.findByRole("dialog", { name: "Add reserve" }))
  }

  it("never recreates a reserve deleted after a lost reply, even after the list refreshes", async () => {
    const user = userEvent.setup()
    const list = overview(null)
    const writes = renderPage(list, () => {
      Object.assign(list, overview(reserveOf(25_000)))
      return writes.length === 1 ? json({}, 502) : json({ id: "replacement" })
    })
    const table = within(await screen.findByRole("table"))
    const dialog = await openAddReserve(user)
    const field = dialog.getByLabelText("Reserve amount (CZK) *")
    await user.type(field, "25000")
    await user.click(dialog.getByRole("button", { name: "Save" }))
    expect(await dialog.findByRole("alert")).toHaveTextContent("A reserve has already been added")
    expect(table.getByText("Outside categories")).toBeInTheDocument()

    Object.assign(list, overview(null))
    window.dispatchEvent(new Event("visibilitychange"))
    await waitFor(() => expect(table.queryByText("Outside categories")).toBeNull())
    expect(dialog.getByRole("alert")).toHaveTextContent("A reserve has already been added")
    expect(field).toBeDisabled()
    expect(dialog.queryByRole("button", { name: "Save" })).toBeNull()
    fireEvent.submit(field.closest("form")!)
    await user.click(dialog.getByText("Close"))
    expect(writes).toEqual([["PUT", "economics/reserve", { amount: 25_000 }]])

    const fresh = await openAddReserve(user)
    await user.type(fresh.getByLabelText("Reserve amount (CZK) *"), "25000")
    await user.click(fresh.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(writes).toHaveLength(2)
  })

  it.each([
    [409, "A reserve has already been added"],
    [502, "We couldn't confirm whether the reserve was saved"],
  ] as const)(
    "blocks a second creation after HTTP %i even if the overview is empty",
    async (status, message) => {
      const user = userEvent.setup()
      const writes = renderPage(overview(null), () =>
        json(status === 409 ? { code: "COST_RESERVE_CHANGED" } : {}, status),
      )
      const dialog = await openAddReserve(user)
      await user.type(dialog.getByLabelText("Reserve amount (CZK) *"), "0")
      await user.click(dialog.getByRole("button", { name: "Save" }))
      expect(await dialog.findByRole("alert")).toHaveTextContent(message)
      expect(dialog.queryByRole("button", { name: "Save" })).toBeNull()
      expect(writes).toHaveLength(1)
    },
  )

  it("allows a corrected amount after the server rejected the first one", async () => {
    const user = userEvent.setup()
    const writes = renderPage(overview(null), () =>
      writes.length === 1 ? json({ code: "VALIDATION_FAILED" }, 400) : json({ id: "reserve" }),
    )
    const dialog = await openAddReserve(user)
    const field = dialog.getByLabelText("Reserve amount (CZK) *")
    await user.type(field, "100")
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await dialog.findByRole("alert")
    await user.clear(field)
    await user.type(field, "50")
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(writes.map(([, , body]) => body)).toEqual([{ amount: 100 }, { amount: 50 }])
  })

  it("refuses an amount above the limit before sending it", async () => {
    const user = userEvent.setup()
    const writes = renderPage(overview(null))

    await user.click(await screen.findByRole("button", { name: "More actions" }))
    await user.click(await screen.findByRole("menuitem", { name: "Add reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Add reserve" }))
    await user.type(dialog.getByLabelText("Reserve amount (CZK) *"), "100000001")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    expect(await dialog.findByText("The amount can be at most CZK 100,000,000.")).toBeVisible()
    expect(writes).toEqual([])
  })

  it("changes the amount of an existing reserve", async () => {
    const user = userEvent.setup()
    const writes = renderPage(overview(reserveOf(20_000)))

    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit reserve" }))
    const field = dialog.getByLabelText("Reserve amount (CZK) *")
    expect(field).toHaveValue("20,000")
    await user.clear(field)
    await user.type(field, "25000")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() =>
      expect(writes).toEqual([
        [
          "PUT",
          "economics/reserve",
          { amount: 25_000, reserveId: "reserve", originalAmount: 20_000 },
        ],
      ]),
    )
  })

  it("keeps gateway errors out of the Czech reserve form", async () => {
    await i18n.changeLanguage("cs")
    const user = userEvent.setup()
    renderPage(overview(reserveOf(100)), () => new Response("Bad Gateway", { status: 502 }))
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Další akce: Rozpočtová rezerva" }))
    await user.click(await screen.findByRole("menuitem", { name: "Upravit rezervu" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Upravit rezervu" }))
    await user.click(dialog.getByRole("button", { name: "Uložit" }))
    const alert = await dialog.findByRole("alert")
    expect(alert).toHaveTextContent("Nepodařilo se ověřit, zda se rezerva uložila.")
    expect(alert).not.toHaveTextContent(/Bad Gateway|Request failed|\/economics\/reserve/)
  })

  it("keeps the original edit target after the list refreshes with a replacement", async () => {
    const user = userEvent.setup()
    const list = overview({ ...reserveOf(100), id: "original" })
    const writes = renderPage(list, () => {
      Object.assign(list, overview({ ...reserveOf(25_000), id: "replacement" }))
      return json({ code: "FORBIDDEN" }, 403)
    })
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit reserve" }))
    const save = dialog.getByRole("button", { name: "Save" })
    await user.click(save)
    await dialog.findByRole("alert")
    await user.click(save)
    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes.map(([, , body]) => body)).toEqual([
      { amount: 100, reserveId: "original", originalAmount: 100 },
      { amount: 100, reserveId: "original", originalAmount: 100 },
    ])
  })

  it("keeps the amount from opening the edit dialog after a correction in another tab", async () => {
    const user = userEvent.setup()
    const list = overview(reserveOf(100))
    const writes = renderPage(list, () => json({ code: "COST_RESERVE_CHANGED" }, 409))
    const table = within(await screen.findByRole("table"))
    const row = table.getByRole("row", { name: /^Budget reserve/ })
    await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit reserve" }))

    Object.assign(list, overview(reserveOf(25_000)))
    window.dispatchEvent(new Event("visibilitychange"))
    await waitFor(() => expect(text(row)).toContain("CZK 25,000"))
    await user.click(dialog.getByRole("button", { name: "Save" }))
    expect(await dialog.findByRole("alert")).toHaveTextContent("The reserve has changed")
    expect(writes).toEqual([
      ["PUT", "economics/reserve", { amount: 100, reserveId: "reserve", originalAmount: 100 }],
    ])
  })

  const openDelete = async (user: ReturnType<typeof userEvent.setup>, isMobile = false) => {
    const list = isMobile
      ? await screen.findByRole("group", { name: "Costs" })
      : await screen.findByRole("table")
    await user.click(within(list).getByRole("button", { name: "More actions: Budget reserve" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete reserve" }))
    return within(await screen.findByRole("dialog", { name: "Delete reserve?" }))
  }

  it.each([false, true])(
    "confirms deleting a reserve without draws (closed: %s)",
    async (isClosed) => {
      const user = userEvent.setup()
      const list = overview(reserveOf(20_000, [], isClosed))
      const writes = renderPage(list, () => {
        Object.assign(list, overview(null))
        return new Response(null, { status: 204 })
      })
      const dialog = await openDelete(user)
      expect(writes).toEqual([])
      await user.click(dialog.getByRole("button", { name: "Delete" }))
      await waitFor(() => expect(writes).toEqual([["DELETE", "economics/reserve", undefined]]))
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(screen.queryByText("Budget reserve")).toBeNull()
      expect(screen.getByRole("button", { name: "More actions" })).toHaveFocus()
    },
  )

  it("shows a translated fallback when the deletion response has no known code", async () => {
    const user = userEvent.setup()
    renderPage(overview(reserveOf(100)), () => json({ message: "Bad Gateway" }, 502))
    const dialog = await openDelete(user)
    await user.click(dialog.getByRole("button", { name: "Delete" }))
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "We couldn't confirm the change. Check the costs overview.",
    )
  })

  it("keeps the confirmed reserve ID and amount when a failed deletion refreshes the list", async () => {
    const user = userEvent.setup()
    const list = overview({ ...reserveOf(20_000), id: "original" })
    const targets: Record<string, string>[] = []
    renderPage(list, (request) => {
      targets.push(Object.fromEntries(new URL(request.url).searchParams))
      Object.assign(list, overview({ ...reserveOf(25_000), id: "replacement" }))
      return json({ code: "FORBIDDEN" }, 403)
    })
    const dialog = await openDelete(user)
    await user.click(dialog.getByRole("button", { name: "Delete" }))
    expect(await dialog.findByRole("alert")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Delete" }))
    const confirmed = { reserveId: "original", originalAmount: "20000" }
    await waitFor(() => expect(targets).toEqual([confirmed, confirmed]))
  })

  it("requires a fresh confirmation to delete the same reserve after its amount changes", async () => {
    const user = userEvent.setup()
    const list = overview(reserveOf(0))
    const amounts: (string | null)[] = []
    renderPage(list, (request) => {
      amounts.push(new URL(request.url).searchParams.get("originalAmount"))
      if (amounts.length === 1) return json({ code: "COST_RESERVE_CHANGED" }, 409)
      Object.assign(list, overview(null))
      return new Response(null, { status: 204 })
    })
    const table = within(await screen.findByRole("table"))
    const row = table.getByRole("row", { name: /^Budget reserve/ })
    const dialog = await openDelete(user)
    Object.assign(list, overview(reserveOf(25_000)))
    window.dispatchEvent(new Event("visibilitychange"))
    await waitFor(() => expect(text(row)).toContain("CZK 25,000"))

    await user.click(dialog.getByRole("button", { name: "Delete" }))
    expect(await dialog.findByText(/The reserve has changed/)).toBeVisible()
    expect(dialog.queryByRole("button", { name: "Delete" })).toBeNull()
    expect(amounts).toEqual(["0"])
    await user.click(dialog.getByText("Close"))
    const fresh = await openDelete(user)
    await user.click(fresh.getByRole("button", { name: "Delete" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(amounts).toEqual(["0", "25000"])
  })

  it("explains why a phone user cannot delete a reserve with draws", async () => {
    window.innerWidth = 360
    const user = userEvent.setup()
    const writes = renderPage(overview(reserveOf(20_000, [draw("d1", 1250, "First aid", null)])))
    const dialog = await openDelete(user, true)
    expect(dialog.getByText(/because it has expenses/)).toBeVisible()
    expect(dialog.queryByRole("button", { name: "Delete" })).toBeNull()
    await user.click(dialog.getByText("Close"))
    expect(writes).toEqual([])
  })

  it("explains a draw added by another organizer after opening the confirmation", async () => {
    const user = userEvent.setup()
    const writes = renderPage(overview(reserveOf(20_000)), () =>
      json({ code: "COST_RESERVE_HAS_EXPENSES" }, 409),
    )
    const dialog = await openDelete(user)
    await user.click(dialog.getByRole("button", { name: "Delete" }))
    expect(await dialog.findByText(/because it has expenses/)).toBeVisible()
    expect(dialog.queryByRole("button", { name: "Delete" })).toBeNull()
    expect(writes).toHaveLength(1)
  })

  it("counts only this item's draws in its deletion confirmation", async () => {
    const user = userEvent.setup()
    const list = overview(
      reserveOf(20_000, [
        draw("d1", 1250, "First aid", null),
        draw("d2", 4750, "Longer route", "bus"),
      ]),
    )
    list.categories[0]!.items[0]!.expenses = [
      { ...draw("d3", 8000, "Deposit", "bus"), fromReserve: false },
    ]
    const requests: URL[] = []
    renderPage(list, (request) => {
      requests.push(new URL(request.url))
      return new Response(null, { status: 204 })
    })
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Bus" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))
    const dialog = await screen.findByRole("dialog", { name: "Delete item?" })
    expect(text(dialog)).toContain("2 (total CZK 12,750)")
    await user.click(within(dialog).getByRole("button", { name: "Delete with expenses" }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]?.searchParams.get("expenseCount")).toBe("2")
    expect(requests[0]?.searchParams.get("expenseTotal")).toBe("12750")
  })

  it("blocks deleting an item that has drawn from a closed reserve", async () => {
    const user = userEvent.setup()
    const writes = renderPage(
      overview(reserveOf(3000, [draw("d1", 4750, "Longer route", "bus")], true)),
    )
    const table = within(await screen.findByRole("table"))
    expect(table.getByText("Overdrawn: CZK 1,750")).toBeVisible()
    await user.click(table.getByRole("button", { name: "More actions: Bus" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Delete item?" }))
    expect(dialog.getByText(/The reserve is closed/)).toBeVisible()
    expect(dialog.queryByRole("button", { name: /Delete/ })).toBeNull()
    expect(writes).toEqual([])
  })

  it.each(["desktop", "phone"])(
    "dismisses the open %s menu when a refresh replaces the reserve",
    async (layout) => {
      const user = userEvent.setup()
      const list = overview(reserveOf(100))
      const writes = renderPage(list)
      const costs =
        layout === "phone"
          ? await screen.findByRole("group", { name: "Costs" })
          : await screen.findByRole("table")
      await user.click(within(costs).getByRole("button", { name: "More actions: Budget reserve" }))
      const close = await screen.findByRole("menuitem", { name: "Close reserve" })

      Object.assign(list, overview({ ...reserveOf(1500), id: "replacement" }))
      window.dispatchEvent(new Event("visibilitychange"))

      await waitFor(() => expect(text(costs)).toContain("Left: CZK 1,500"))
      expect(close).not.toBeInTheDocument()
      expect(screen.queryByRole("menu")).not.toBeInTheDocument()
      expect(writes).toEqual([])
    },
  )

  it("closes the displayed reserve and reports the server change after another draw", async () => {
    const user = userEvent.setup()
    const success = vi.spyOn(notify, "success")
    const targets: (string | null)[] = []
    const writes = renderPage(overview(reserveOf(100)), (request) => {
      targets.push(new URL(request.url).searchParams.get("reserveId"))
      return json({ forecastChange: -20 })
    })

    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
    await user.click(
      await screen.findByRole("menuitem", { name: "Close reserve" }, { timeout: 5000 }),
    )

    await waitFor(() => expect(writes).toEqual([["POST", "economics/reserve/close", undefined]]), {
      timeout: 5000,
    })
    expect(targets).toEqual(["reserve"])
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Reserve closed · Event costs −CZK\u00a020"),
    )
  })

  it("translates a network failure while closing the reserve", async () => {
    const user = userEvent.setup()
    const error = vi.spyOn(notify, "error")
    renderPage(overview(reserveOf(100)), () => {
      throw new TypeError("Failed to fetch")
    })
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
    await user.click(await screen.findByRole("menuitem", { name: "Close reserve" }))
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "We couldn't confirm the change. Check the costs overview.",
      ),
    )
  })

  it("does not claim a cost increase when another organizer already reopened the reserve", async () => {
    const user = userEvent.setup()
    const success = vi.spyOn(notify, "success")
    const writes = renderPage(overview(reserveOf(100, [], true)), () => json({ forecastChange: 0 }))
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
    await user.click(await screen.findByRole("menuitem", { name: "Reopen reserve" }))
    await waitFor(() => expect(writes).toEqual([["POST", "economics/reserve/reopen", undefined]]))
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Reserve reopened · Event costs unchanged"),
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
    expect(dialog.queryByText(/Reserve overdraft:/)).toBeNull()
  })

  it("warns that the reserve will be overdrawn, and still saves the expense", async () => {
    const { user, writes, dialog } = await open(
      overview(reserveOf(20_000, [draw("d1", 6000, "First aid", null)])),
      "Record expense: Budget reserve",
    )

    await user.type(dialog.getByLabelText("Amount (CZK) *"), "16000")

    expect(await dialog.findByText("Reserve overdraft: CZK 2,000")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Record expense" }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toEqual([
      "POST",
      "expenses",
      expect.objectContaining({
        amount: 16_000,
        fromReserve: true,
        reserveId: "reserve",
        reserveBalance: 14_000,
      }),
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

  it("has no choice without a reserve and omits the reserve flag", async () => {
    const { user, writes, dialog } = await open(overview(null), "Record expense: Bus")

    expect(dialog.queryByRole("checkbox", { name: "Pay from the budget reserve" })).toBeNull()
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "100")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]![2]).not.toHaveProperty("fromReserve")
  })

  it.each([false, true])(
    "recognizes a saved draw after a lost response and retries with the same key (receipt=%s)",
    async (hasReceipt) => {
      const user = userEvent.setup()
      const success = vi.spyOn(notify, "success")
      const list = overview(reserveOf(100))
      const lookup = Promise.withResolvers<DraftLookup>()
      const findDraft = vi.fn(() => lookup.promise)
      const writes = renderPage(
        list,
        () => {
          Object.assign(list, overview(reserveOf(100, [draw("saved", 80, "Fuel", null)])))
          return writes.length === 1
            ? json({}, 502)
            : json({ id: "saved", replayed: true, forecastChange: 0 }, 201)
        },
        findDraft,
      )
      const table = within(await screen.findByRole("table"))
      await user.click(table.getByRole("button", { name: "Record expense: Budget reserve" }))
      const dialog = within(await screen.findByRole("dialog"))
      await user.type(dialog.getByLabelText("Amount (CZK) *"), "80")
      await user.type(dialog.getByLabelText("Description"), "Fuel")
      if (hasReceipt) {
        await user.upload(
          dialog.getByLabelText("Receipts", { selector: "input" }),
          new File(["photo"], "fuel.png", { type: "image/png" }),
        )
      }
      const submit = dialog.getByRole("button", { name: "Record expense" })
      await user.click(submit)
      await dialog.findByRole("alert")
      const first = writes[0]![2] as { draftKey: string }
      expect(first.draftKey).toEqual(expect.any(String))
      expect(findDraft).toHaveBeenCalledWith(first.draftKey)
      expect(await table.findByText("Left: CZK 20")).toBeInTheDocument()
      expect(dialog.queryByText(/Reserve overdraft:/)).toBeNull()
      expect(submit).toBeDisabled()
      lookup.resolve({ id: "saved", expectedId: "saved" })
      expect(await dialog.findByText(/Left in the reserve: CZK 100/)).toBeVisible()
      expect(submit).toBeEnabled()
      expect(dialog.queryByText(/Reserve overdraft:/)).toBeNull()
      await user.click(submit)
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(writes).toEqual([writes[0], writes[0]])
      expect(success).toHaveBeenCalledWith("Expense saved")
    },
  )

  it.each([504, 408])(
    "counts a draw once when it commits between the draft lookup and the overview after HTTP %i",
    async (status) => {
      const user = userEvent.setup()
      const checked = Promise.withResolvers<void>()
      const findDraft = vi.fn(() => {
        checked.resolve()
        return { id: null, expectedId: "saved" }
      })
      const readOverview = vi
        .fn(async () => {
          await checked.promise
          return overview(reserveOf(100, [draw("saved", 80, "Fuel", null)]))
        })
        .mockResolvedValueOnce(overview(reserveOf(100)))
      const writes = renderPage(
        readOverview,
        () =>
          writes.length === 1
            ? json({}, status)
            : json({ id: "saved", replayed: true, forecastChange: 0 }, 201),
        findDraft,
      )
      const table = within(await screen.findByRole("table"))
      await user.click(table.getByRole("button", { name: "Record expense: Budget reserve" }))
      const dialog = within(await screen.findByRole("dialog"))
      await user.type(dialog.getByLabelText("Amount (CZK) *"), "80")
      await user.type(dialog.getByLabelText("Description"), "Fuel")
      const submit = dialog.getByRole("button", { name: "Record expense" })
      await user.click(submit)
      expect(await dialog.findByRole("alert")).toHaveTextContent(
        "We couldn't confirm whether the expense was saved.",
      )
      expect(findDraft).toHaveBeenCalledWith((writes[0]![2] as { draftKey: string }).draftKey)
      expect(await table.findByText("Left: CZK 20")).toBeInTheDocument()
      expect(await dialog.findByText(/Left in the reserve: CZK 100/)).toBeVisible()
      expect(dialog.queryByText(/overdraft/i)).toBeNull()
      await user.click(submit)
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(writes).toEqual([writes[0], writes[0]])
    },
  )

  it.each([true, false])(
    "keeps the same draft when switching to the reserve after a lost response (reserve existed: %s)",
    async (hasInitialReserve) => {
      const user = userEvent.setup()
      const list = overview(hasInitialReserve ? reserveOf(100) : null)
      const writes = renderPage(list, () => {
        list.reserve = reserveOf(100)
        return json({}, 502)
      })
      const table = within(await screen.findByRole("table"))
      await user.click(table.getByRole("button", { name: "Record expense: Bus" }))
      const dialog = within(await screen.findByRole("dialog"))
      await user.type(dialog.getByLabelText("Amount (CZK) *"), "80")
      const submit = dialog.getByRole("button", { name: "Record expense" })
      await user.click(submit)
      await dialog.findByRole("alert")
      const first = writes[0]![2] as { draftKey: string }
      expect(first.draftKey).toEqual(expect.any(String))
      await user.click(dialog.getByRole("checkbox", { name: "Pay from the budget reserve" }))
      await user.click(submit)
      await waitFor(() => expect(writes).toHaveLength(2))
      expect(writes[1]![2]).toMatchObject({ draftKey: first.draftKey, fromReserve: true })
    },
  )

  it("warns about a possible overdraft if the draft lookup also fails", async () => {
    const user = userEvent.setup()
    renderPage(
      overview(reserveOf(100)),
      () => json({}, 502),
      () => {
        throw new TypeError("Network unavailable")
      },
    )
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Record expense: Budget reserve" }))
    const dialog = within(await screen.findByRole("dialog"))
    const amount = dialog.getByLabelText("Amount (CZK) *")
    await user.type(amount, "80")
    const submit = dialog.getByRole("button", { name: "Record expense" })
    await user.click(submit)
    await dialog.findByRole("alert")
    await user.clear(amount)
    await user.type(amount, "120")
    expect(await dialog.findByText("Possible reserve overdraft: CZK 20")).toBeVisible()
    expect(submit).toBeEnabled()
  })

  it("still counts an identical draw from another draft after an unsuccessful write", async () => {
    const user = userEvent.setup()
    const list = overview(reserveOf(100))
    renderPage(list, () => {
      Object.assign(list, overview(reserveOf(100, [draw("other", 80, "Fuel", null)])))
      return json({}, 502)
    })
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Record expense: Budget reserve" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "80")
    await user.type(dialog.getByLabelText("Description"), "Fuel")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))
    await dialog.findByRole("alert")
    expect(await dialog.findByText("Reserve overdraft: CZK 60")).toBeVisible()
  })

  it.each([
    {
      replacement: reserveOf(100, [draw("other", 50, "Toll", null)]),
      remaining: 50,
      overdraft: 30,
    },
    { replacement: { ...reserveOf(10), id: "new" }, remaining: 10, overdraft: 70 },
  ])(
    "shows the refreshed overdraft of $overdraft and only saves after a second submit",
    async ({ replacement, remaining, overdraft }) => {
      const user = userEvent.setup()
      const list = overview(reserveOf(100))
      const writes = renderPage(list, () => {
        if (writes.length > 1) return json({ id: "saved", forecastChange: overdraft }, 201)
        Object.assign(list, overview(replacement))
        return json({ code: "COST_RESERVE_CHANGED" }, 409)
      })
      const table = within(await screen.findByRole("table"))
      await user.click(table.getByRole("button", { name: "Record expense: Budget reserve" }))
      const dialog = within(await screen.findByRole("dialog"))
      await user.type(dialog.getByLabelText("Amount (CZK) *"), "80")
      const submit = dialog.getByRole("button", { name: "Record expense" })
      await user.click(submit)
      expect(await dialog.findByRole("alert")).toHaveTextContent("The reserve has changed")
      expect(text(dialog.getByRole("status"))).toContain(
        "Reserve overdraft: CZK " + String(overdraft),
      )
      expect(writes).toHaveLength(1)
      const first = writes[0]![2] as { draftKey: string }
      expect(first).toMatchObject({ amount: 80, reserveId: "reserve", reserveBalance: 100 })
      await user.click(submit)
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(writes[1]![2]).toMatchObject({
        amount: 80,
        draftKey: first.draftKey,
        reserveId: replacement.id,
        reserveBalance: remaining,
      })
    },
  )

  it.each(["missing", "closed"])(
    "keeps the reserve selected after opening the dialog with a %s reserve until a confirmed retry",
    async (initial) => {
      const user = userEvent.setup()
      const list = overview(initial === "missing" ? null : reserveOf(100, [], true))
      const writes = renderPage(list, () =>
        writes.length === 1
          ? json({ code: "COST_RESERVE_CHANGED" }, 409)
          : json({ id: "saved", forecastChange: 0 }, 201),
      )
      const table = within(await screen.findByRole("table"))
      await user.click(table.getByRole("button", { name: "Record expense: Bus" }))
      const dialog = within(await screen.findByRole("dialog"))
      const checkbox = { name: "Pay from the budget reserve" }
      expect(dialog.queryByRole("checkbox", checkbox)).toBeNull()
      await user.type(dialog.getByLabelText("Amount (CZK) *"), "80")

      Object.assign(list, overview({ ...reserveOf(100), id: "selected" }))
      window.dispatchEvent(new Event("visibilitychange"))
      await user.click(await dialog.findByRole("checkbox", checkbox))
      const selectedRow = table.getByText("Budget reserve")
      Object.assign(list, overview({ ...reserveOf(100), id: "replacement" }))
      window.dispatchEvent(new Event("visibilitychange"))
      await waitFor(() => expect(selectedRow).not.toBeInTheDocument())
      expect(dialog.getByRole("checkbox", checkbox)).toBeChecked()
      expect(dialog.getByText(/Left in the reserve: CZK 100/)).toBeVisible()

      const submit = dialog.getByRole("button", { name: "Record expense" })
      await user.click(submit)
      expect(await dialog.findByRole("alert")).toHaveTextContent("The reserve has changed")
      expect(writes).toHaveLength(1)
      expect(writes[0]![2]).toMatchObject({ reserveId: "selected", reserveBalance: 100 })
      await user.click(submit)
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(writes[1]![2]).toMatchObject({ reserveId: "replacement", reserveBalance: 100 })
    },
  )

  it("uses the current reserve when explicitly unticked and ticked again", async () => {
    const list = overview(reserveOf(100))
    const { user, writes, dialog } = await open(list, "Record expense: Budget reserve")
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "80")
    const box = dialog.getByRole("checkbox", { name: "Pay from the budget reserve" })
    await user.click(box)
    Object.assign(list, overview({ ...reserveOf(200), id: "replacement" }))
    window.dispatchEvent(new Event("visibilitychange"))
    await dialog.findByText(/Left in the reserve: CZK 200/)
    await user.click(box)
    await user.click(dialog.getByRole("button", { name: "Record expense" }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]![2]).toMatchObject({ reserveId: "replacement", reserveBalance: 200 })
  })

  it("waits for the reopened reserve preview before retrying a rejected draw", async () => {
    const user = userEvent.setup()
    const list = overview(reserveOf(100))
    const writes = renderPage(list, () => {
      if (writes.length > 1) return json({ id: "saved", forecastChange: 20 }, 201)
      list.reserve = reserveOf(100, [], true)
      return json({ code: "COST_RESERVE_CLOSED" }, 409)
    })
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Record expense: Budget reserve" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Record expense" }))
    const amount = dialog.getByLabelText("Amount (CZK) *")
    await user.type(amount, "10")
    const submit = dialog.getByRole("button", { name: "Record expense" })
    await user.click(submit)
    await dialog.findByRole("alert")
    expect(dialog.getByRole("checkbox", { name: "Pay from the budget reserve" })).toBeChecked()
    expect(submit).toBeDisabled()
    list.reserve = reserveOf(100)
    await user.clear(amount)
    await user.type(amount, "120{Enter}")
    fireEvent.submit(submit.closest("form")!)
    await user.click(submit)
    expect(writes).toHaveLength(1)

    window.dispatchEvent(new Event("visibilitychange"))
    await dialog.findByText("Reserve overdraft: CZK 20")
    expect(submit).toBeEnabled()
    await user.click(submit)
    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes[1]![2]).toMatchObject({ fromReserve: true, amount: 120, reserveBalance: 100 })
  })

  it("allows an explicit switch to an ordinary expense after the reserve disappears", async () => {
    const list = overview(reserveOf(100))
    const { user, writes, dialog } = await open(list, "Record expense: Budget reserve")
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "80")
    list.reserve = null
    window.dispatchEvent(new Event("visibilitychange"))
    await dialog.findByText(/There is no budget reserve/)
    const submit = dialog.getByRole("button", { name: "Record expense" })
    expect(submit).toBeDisabled()
    await user.click(dialog.getByRole("checkbox", { name: "Pay from the budget reserve" }))
    expect(submit).toBeEnabled()
    await user.click(submit)
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]![2]).not.toHaveProperty("fromReserve")
  })

  it("has no choice once the reserve is closed", async () => {
    const { dialog } = await open(overview(reserveOf(20_000, [], true)), "Record expense: Bus")

    expect(dialog.queryByRole("checkbox", { name: "Pay from the budget reserve" })).toBeNull()
  })
})

describe("CostsPage · changing a draw", () => {
  const expand = async (list: CostOverview, onWrite?: (request: Request) => Response) => {
    const user = userEvent.setup()
    const writes = renderPage(list, onWrite)
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Show expenses: Budget reserve" }))
    return { user, writes, table }
  }

  it.each(["Edit", "Delete"])(
    "keeps the version seen when opening the %s expense dialog",
    async (action) => {
      const expense = draw("d1", 80, "Fuel", "bus")
      const list = overview(reserveOf(100, [expense]))
      const versions: (string | null)[] = []
      const { user, writes, table } = await expand(list, (request) => {
        const version = new URL(request.url).searchParams.get("version")
        versions.push(version)
        return version === "v2"
          ? new Response(null, { status: 204 })
          : json({ code: "COST_EXPENSE_CHANGED" }, 409)
      })
      await user.click(table.getByRole("button", { name: action + " expense: Fuel" }))
      const dialog = within(await screen.findByRole("dialog"))
      list.reserve = {
        ...reserveOf(200, [{ ...expense, amount: 150, description: "Diesel", version: "v2" }]),
        id: "replacement",
      }
      window.dispatchEvent(new Event("visibilitychange"))
      await table.findByText("Diesel")

      if (action === "Edit") {
        await user.click(dialog.getByRole("button", { name: "Delete expense" }))
      }
      const confirm = within(await screen.findByRole("dialog", { name: "Delete expense?" }))
      expect(confirm.getByText(/The expense Fuel \(CZK 80\)/)).toBeVisible()
      await user.click(confirm.getByRole("button", { name: "Delete" }))
      expect(await confirm.findByRole("alert")).toHaveTextContent(
        "The expense has changed. Close the dialog and reopen the expense.",
      )
      expect(writes).toEqual([["DELETE", "cost-items/bus/expenses/d1", undefined]])
      expect(versions).toEqual(["v1"])

      await user.click(confirm.getByRole("button", { name: "Cancel" }))
      await user.click(table.getByRole("button", { name: "Delete expense: Diesel" }))
      await user.click(await screen.findByRole("button", { name: "Delete" }))
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(versions).toEqual(["v1", "v2"])
    },
  )

  it("keeps the original version when switching source after a date and description change", async () => {
    const expense = draw("d1", 80, "Fuel", null)
    const list = overview(reserveOf(100, [expense]))
    const { user, writes, table } = await expand(list, () =>
      writes.length === 1 ? json({ code: "COST_EXPENSE_CHANGED" }, 409) : json({ id: "d1" }),
    )
    await user.click(table.getByRole("button", { name: "Edit expense: Fuel" }))
    const dialog = within(await screen.findByRole("dialog"))
    const updated = { ...expense, date: "2026-11-26", description: "Diesel", version: "v2" }
    list.reserve = reserveOf(100, [updated])
    window.dispatchEvent(new Event("visibilitychange"))
    await table.findByText("Diesel")
    await user.click(dialog.getByRole("checkbox", { name: "Pay from the budget reserve" }))
    await user.click(dialog.getByRole("button", { name: "Save" }))
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "The expense has changed. Close the dialog and reopen the expense.",
    )
    expect(writes).toEqual([
      [
        "PUT",
        "expenses/d1",
        expect.objectContaining({
          originalVersion: expense.version,
          date: expense.date,
          description: expense.description,
          fromReserve: false,
          originalFromReserve: true,
        }),
      ],
    ])

    await user.click(dialog.getByRole("button", { name: "Cancel" }))
    await user.click(table.getByRole("button", { name: "Edit expense: Diesel" }))
    const reopened = within(await screen.findByRole("dialog"))
    await user.click(reopened.getByRole("checkbox", { name: "Pay from the budget reserve" }))
    await user.click(reopened.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(writes[1]).toEqual([
      "PUT",
      "expenses/d1",
      expect.objectContaining({
        originalVersion: updated.version,
        date: updated.date,
        description: updated.description,
        fromReserve: false,
      }),
    ])
  })

  it("keeps the original amount when a refresh changes the draw during a description edit", async () => {
    const list = overview(reserveOf(100, [draw("d1", 80, "Fuel", null)]))
    const { user, writes, table } = await expand(list, () =>
      json({ code: "COST_EXPENSE_AMOUNT_CHANGED" }, 409),
    )
    await user.click(table.getByRole("button", { name: "Edit expense: Fuel" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.type(dialog.getByLabelText("Description"), " receipt")
    list.reserve = reserveOf(100, [draw("d1", 20, "Fuel", null)])
    window.dispatchEvent(new Event("visibilitychange"))
    await table.findByText("Left: CZK 80")
    await user.click(dialog.getByRole("button", { name: "Save" }))
    expect(await dialog.findByRole("alert")).toHaveTextContent("The expense amount has changed")
    expect(writes[0]![2]).toMatchObject({
      description: "Fuel receipt",
      originalAmount: 80,
      originalReserveId: "reserve",
      reserveBalance: 100,
    })
  })

  it("keeps the original reserve when a replacement is selected and then unticked", async () => {
    const drawToEdit = draw("d1", 80, "Fuel", null)
    const list = overview(reserveOf(100, [drawToEdit]))
    const { user, writes, table } = await expand(list, () =>
      json({ code: "COST_EXPENSE_SOURCE_CHANGED" }, 409),
    )
    await user.click(table.getByRole("button", { name: "Edit expense: Fuel" }))
    const dialog = within(await screen.findByRole("dialog"))
    const box = dialog.getByRole("checkbox", { name: "Pay from the budget reserve" })
    const save = dialog.getByRole("button", { name: "Save" })
    list.reserve = { ...reserveOf(200, [drawToEdit]), id: "replacement" }
    window.dispatchEvent(new Event("visibilitychange"))
    await dialog.findByText(/Left in the reserve: CZK 200/)
    await user.click(box)
    await user.click(box)
    await user.click(save)
    await dialog.findByRole("alert")
    expect(writes[0]![2]).toMatchObject({ reserveId: "replacement", originalReserveId: "reserve" })
    await user.click(box)
    await user.click(save)
    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes[1]![2]).toMatchObject({ fromReserve: false, originalReserveId: "reserve" })
    expect(writes[1]![2]).not.toHaveProperty("reserveId")
  })

  it("sends the original amount when moving an ordinary expense into the reserve", async () => {
    const user = userEvent.setup()
    const list = overview(reserveOf(100))
    list.categories[0]!.items[0]!.expenses = [
      { ...draw("d1", 80, "Fuel", "bus"), fromReserve: false },
    ]
    const writes = renderPage(list)
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Show expenses: Bus" }))
    await user.click(table.getByRole("button", { name: "Edit expense: Fuel" }))
    const dialog = within(await screen.findByRole("dialog"))
    const amount = dialog.getByLabelText("Amount (CZK) *")
    await user.clear(amount)
    await user.type(amount, "90")
    await user.click(dialog.getByRole("checkbox", { name: "Pay from the budget reserve" }))
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]![2]).toMatchObject({
      originalAmount: 80,
      originalVersion: "v1",
      amount: 90,
      originalFromReserve: false,
      fromReserve: true,
      reserveId: "reserve",
    })
    expect(writes[0]![2]).not.toHaveProperty("originalReserveId")
  })

  it("keeps the original source when another organizer moves an expense to the reserve", async () => {
    const user = userEvent.setup()
    const list = overview(reserveOf(100))
    const expense = draw("d1", 80, "Fuel", "bus")
    list.categories[0]!.items[0]!.expenses = [{ ...expense, fromReserve: false }]
    const writes = renderPage(list, () => {
      Object.assign(list, overview(reserveOf(100, [expense])))
      return json({ code: "COST_EXPENSE_SOURCE_CHANGED" }, 409)
    })
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Show expenses: Bus" }))
    await user.click(table.getByRole("button", { name: "Edit expense: Fuel" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    await user.type(dialog.getByLabelText("Description"), " receipt")
    const save = dialog.getByRole("button", { name: "Save" })
    await user.click(save)

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "The funding source for this expense has changed. Close the dialog and reopen the expense.",
    )
    expect(writes).toEqual([
      [
        "PUT",
        "cost-items/bus/expenses/d1",
        expect.objectContaining({
          description: "Fuel receipt",
          originalFromReserve: false,
          fromReserve: false,
        }),
      ],
    ])
    await user.click(save)
    await waitFor(() => expect(writes).toEqual([writes[0], writes[0]]))
  })

  it.each([
    ["bus", "cost-items/bus/expenses/d1"],
    [null, "expenses/d1"],
  ])("returns a draw to its original location (%s) only when unticked", async (itemId, path) => {
    const { user, table, writes } = await expand(
      overview(reserveOf(20_000, [draw("d1", 4750, "Repairs", itemId)])),
    )
    await user.click(table.getByRole("button", { name: "Edit expense: Repairs" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    const box = dialog.getByRole("checkbox", { name: "Pay from the budget reserve" })
    expect(box).toBeChecked()
    expect(dialog.getByText(/Left in the reserve: CZK 20,000/)).toBeVisible()
    await user.click(box)
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(writes).toEqual([
        [
          "PUT",
          path,
          expect.objectContaining({
            amount: 4750,
            fromReserve: false,
            originalFromReserve: true,
            originalAmount: 4750,
            originalReserveId: "reserve",
          }),
        ],
      ]),
    )
  })

  it.each(["reserve", "item"])(
    "keeps receipts accessible but locks the draw when the %s is closed",
    async (closed) => {
      const expense = {
        ...draw("d1", 4750, "Repairs", "bus"),
        receipts: [{ id: "r", fileName: "bus.pdf", contentType: "application/pdf" }],
      }
      const list = overview(reserveOf(20_000, [expense], closed === "reserve"))
      list.categories[0]!.items[0]!.closed = closed === "item"
      const { table } = await expand(list)
      expect(table.getByRole("button", { name: "Receipt · Repairs" })).toBeVisible()
      expect(table.queryByRole("button", { name: "Edit expense: Repairs" })).toBeNull()
      expect(table.queryByRole("button", { name: "Delete expense: Repairs" })).toBeNull()
    },
  )

  it("uses the refreshed draw amount after losing the response to an edit", async () => {
    const list = overview(reserveOf(100, [draw("d1", 80, "Fuel", null)]))
    const { user, table } = await expand(list, () => {
      list.reserve = reserveOf(100, [draw("d1", 20, "Fuel", null)])
      return json({}, 502)
    })
    await user.click(table.getByRole("button", { name: "Edit expense: Fuel" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    const amount = dialog.getByLabelText("Amount (CZK) *")
    await user.clear(amount)
    await user.type(amount, "20")
    const save = dialog.getByRole("button", { name: "Save" })
    await user.click(save)
    await waitFor(() => expect(save).toBeEnabled())

    await user.clear(amount)
    await user.type(amount, "120")
    expect(dialog.getByText(/Left in the reserve: CZK 100/)).toBeVisible()
    expect(dialog.getByText("Reserve overdraft: CZK 20")).toBeVisible()
  })

  it("counts the existing overdraft but replaces the draw being edited", async () => {
    const { user, table, writes } = await expand(
      overview(reserveOf(100, [draw("d1", 125, "Fuel", null), draw("d2", 5, "Toll", "bus")])),
    )
    await user.click(table.getByRole("button", { name: "Edit expense: Toll" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    const amount = dialog.getByLabelText("Amount (CZK) *")
    await user.clear(amount)
    await user.type(amount, "10")
    expect(dialog.getByText(/Left in the reserve: CZK 0/)).toBeVisible()
    expect(dialog.getByText("Reserve overdraft: CZK 35")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(writes).toEqual([
        [
          "PUT",
          "cost-items/bus/expenses/d2",
          expect.objectContaining({
            amount: 10,
            fromReserve: true,
            originalFromReserve: true,
            originalAmount: 5,
            originalReserveId: "reserve",
            reserveId: "reserve",
            reserveBalance: -25,
          }),
        ],
      ]),
    )
  })
})
