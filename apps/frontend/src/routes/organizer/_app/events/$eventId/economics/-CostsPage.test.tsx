import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { notify } from "@/lib/notify"
import { footerButtonNames } from "@/test/dialog-footer"

import { reserveOf } from "@/features/economics/lib/reserve.fixture"

import { CostsPage } from "./-CostsPage"

const item = (id: string, name: string, amount: number) => ({
  id,
  name,
  calculation: "FIXED",
  amount,
  quantity: null,
  participantCount: null,
  plan: amount,
  paid: 0,
  forecast: amount,
  closed: false,
  saved: 0,
  expenses: [],
})
const empty = {
  participantCount: 96,
  itemCount: 0,
  categories: [],
  categorySummaries: [],
  unassignedExpenses: { categoryId: "other", paid: 0, expenses: [] },
  estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
  total: { plan: 0, paid: 0, forecast: 0 },
  incomes: [],
  result: {
    otherIncome: 0,
    collected: 0,
    expectedIncome: 0,
    expectedBalance: 0,
    costs: 0,
    paid: 0,
    remaining: 0,
    balance: -0,
    overpayments: 0,
  },
}
const filled = {
  participantCount: 96,
  itemCount: 2,
  categories: [
    {
      id: "venue",
      name: "Venue",
      plan: 45_000,
      paid: 0,
      forecast: 45_000,
      items: [item("rent", "Rent", 45_000)],
    },
    {
      id: "transport",
      name: "Transport",
      plan: 12_000,
      paid: 0,
      forecast: 12_000,
      items: [item("bus", "Bus", 12_000)],
    },
  ],
  categorySummaries: [],
  unassignedExpenses: { categoryId: "other", paid: 0, expenses: [] },
  estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
  total: { plan: 57_000, paid: 0, forecast: 57_000 },
  incomes: [],
  result: {
    otherIncome: 0,
    collected: 0,
    expectedIncome: 0,
    expectedBalance: 0,
    costs: 57_000,
    paid: 0,
    remaining: 57_000,
    balance: -57_000,
    overpayments: 0,
  },
}
const categories = [
  { id: "venue", name: "Venue", defaultKey: "VENUE", usedBy: null },
  { id: "transport", name: "Transport", defaultKey: "TRANSPORT", usedBy: null },
]

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })

/** The API of one event: `overview` answers the list, `create` a POST, `change` a PUT or DELETE. */
function renderPage({
  overview,
  create = () => Promise.resolve(json({ id: "bus" }, 201)),
  change = () => Promise.resolve(json({ id: "bus" })),
  list = () => categories,
}: {
  overview: () => Promise<Response>
  create?: (body: unknown) => Promise<Response>
  change?: (request: Request) => Promise<Response>
  list?: () => unknown
}) {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "POST") return create(await request.json())
    if (request.method !== "GET") return change(request)
    return request.url.endsWith("/cost-categories") ? json(list()) : overview()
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
  return fetch
}

/** Texts of the elements, with the non-breaking space of an amount as a plain one. */
const texts = (elements: HTMLElement[]) =>
  elements.map((element) => element.textContent?.replaceAll("\u00a0", " "))

const answering = (body: unknown) => () => Promise.resolve(json(body))

const openDialog = async () => {
  const user = userEvent.setup()
  // The button of the loading state is replaced by the one of the empty state.
  await screen.findByRole("heading", { name: "No costs yet" })
  await user.click(await screen.findByRole("button", { name: "Add item" }))
  return { user, dialog: within(await screen.findByRole("dialog", { name: "Add item" })) }
}

const fill = async ({ user, dialog }: Awaited<ReturnType<typeof openDialog>>, amount = "12000") => {
  await user.type(dialog.getByLabelText("Name *"), "Bus")
  await user.click(dialog.getByRole("combobox", { name: "Category *" }))
  await user.click(await screen.findByRole("option", { name: "Transport" }))
  await user.type(dialog.getByLabelText("Amount (CZK) *"), amount)
}

const width = window.innerWidth

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.innerWidth = width
  await i18n.changeLanguage("en")
})

describe("CostsPage", () => {
  it("offers a text-only add action in the reserve menu", async () => {
    const user = userEvent.setup()
    renderPage({ overview: answering(empty) })
    await user.click(await screen.findByRole("button", { name: "More actions" }))
    const add = await screen.findByRole("menuitem", { name: "Add reserve" })
    expect(add.querySelector("svg")).toBeNull()
  })

  it.each([false, true])(
    "separates Delete from the text-only reserve actions (closed: %s)",
    async (isClosed) => {
      const user = userEvent.setup()
      renderPage({ overview: answering({ ...empty, reserve: reserveOf(0, [], isClosed) }) })
      const table = within(await screen.findByRole("table"))
      await user.click(table.getByRole("button", { name: "More actions: Budget reserve" }))
      const menu = within(await screen.findByRole("menu"))
      const items = menu.getAllByRole("menuitem")
      for (const action of items) expect(action.querySelector("svg")).toBeNull()
      const remove = menu.getByRole("menuitem", { name: "Delete reserve" })
      expect(items.at(-1)).toBe(remove)
      expect(remove.previousElementSibling).toBe(menu.getByRole("separator"))
    },
  )

  it("opens the overpayments explanation by touch from the collected metric", async () => {
    const user = userEvent.setup()
    renderPage({
      overview: answering({ ...filled, result: { ...filled.result, overpayments: 800 } }),
    })

    const trigger = await screen.findByRole("button", { name: "About overpayments" })
    expect(trigger.closest("dt")).toHaveTextContent("Collected")
    expect(screen.queryByText(/excluded from the result/)).not.toBeInTheDocument()

    await user.pointer({ keys: "[TouchA]", target: trigger })

    expect(trigger).toHaveAccessibleDescription(
      "Overpayments: CZK\u00a0800 · excluded from the result",
    )
  })

  it("lists items under their categories with plan, „In the result“ and the total", async () => {
    renderPage({ overview: answering(filled) })

    const table = within(await screen.findByRole("table"))
    expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Item",
      "Calculation",
      "Plan",
      "Paid",
      "In the result",
    ])
    expect(texts(table.getAllByRole("row"))).toEqual([
      "ItemCalculationPlanPaidIn the result",
      "VenueCZK 45,000",
      "RentFixed amountCZK 45,000CZK 0CZK 45,000",
      "TransportCZK 12,000",
      "BusFixed amountCZK 12,000CZK 0CZK 12,000",
      "TotalCZK 57,000CZK 0CZK 57,000",
    ])
    expect(screen.getByText("Items: 2")).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Costs" })).toBeChecked()
    expect(screen.getByRole("button", { name: "Add item" })).toBeEnabled()
  })

  it("filters items and their expenses and totals in the table and cards", async () => {
    const rent = {
      ...item("rent", "Rent", 45_000),
      paid: 50_000,
      forecast: 50_000,
      expenses: [
        {
          id: "rent-expense",
          version: "v1",
          amount: 50_000,
          date: "2026-11-20",
          description: "Rental bill",
        },
      ],
    }
    const bus = {
      ...item("bus", "Bus", 12_000),
      paid: 6_000,
      expenses: [
        {
          id: "bus-expense",
          version: "v1",
          amount: 6_000,
          date: "2026-11-20",
          description: "Bus bill",
        },
      ],
    }
    const overview = {
      ...filled,
      itemCount: 3,
      categories: [
        {
          id: "venue",
          name: "Venue",
          plan: 50_000,
          paid: 50_000,
          forecast: 55_000,
          items: [rent, item("hall", "Hall", 5_000)],
        },
        {
          id: "transport",
          name: "Transport",
          plan: 12_000,
          paid: 6_000,
          forecast: 12_000,
          items: [bus],
        },
      ],
      total: { plan: 62_000, paid: 56_000, forecast: 67_000 },
      result: {
        ...filled.result,
        costs: 67_000,
        paid: 56_000,
        remaining: 11_000,
        balance: -67_000,
      },
    }
    renderPage({ overview: answering(overview) })
    const user = userEvent.setup()
    const table = within(await screen.findByRole("table"))
    const cards = within(screen.getByRole("group", { name: "Costs" }))
    const filter = screen.getByRole("combobox", { name: "Category" })
    const choose = async (name: string) => {
      await user.click(filter)
      await user.click(await screen.findByRole("option", { name }))
    }

    await user.click(table.getByRole("button", { name: "Show expenses: Rent" }))
    await user.click(table.getByRole("button", { name: "Show expenses: Bus" }))
    expect(table.getByText("Bus bill")).toBeInTheDocument()

    await choose("Venue")
    expect(filter).toHaveTextContent("Venue")
    expect(table.getByText("Rental bill")).toBeInTheDocument()
    expect(table.getByText("Hall")).toBeInTheDocument()
    expect(table.queryByText("Bus")).not.toBeInTheDocument()
    expect(table.queryByText("Bus bill")).not.toBeInTheDocument()
    expect(texts([table.getByText("Total in selection").closest("tr")!])).toEqual([
      "Total in selectionCZK 50,000CZK 50,000CZK 55,000",
    ])
    expect(cards.getByText("Total in selection")).toBeInTheDocument()
    expect(cards.getByText("Plan: CZK 50,000 · Paid: CZK 50,000")).toBeInTheDocument()
    expect(cards.queryByText("Bus")).not.toBeInTheDocument()
    expect(screen.getByText("Paid CZK 56,000 · plan CZK 11,000")).toBeInTheDocument()

    await choose("Transport")
    expect(table.getByText("Bus bill")).toBeInTheDocument()
    expect(table.queryByText("Rental bill")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Clear filter" }))
    expect(filter).toHaveFocus()
    expect(table.getByText("Bus bill")).toBeInTheDocument()
    expect(table.getByText("Rental bill")).toBeInTheDocument()
    expect(texts([table.getByText("Total").closest("tr")!])).toEqual([
      "TotalCZK 62,000CZK 56,000CZK 67,000",
    ])
    expect(screen.queryByRole("button", { name: "Clear filter" })).not.toBeInTheDocument()

    await choose("Venue")
    await choose("All")
    expect(table.getByText("Bus bill")).toBeInTheDocument()
    expect(table.getByText("Total")).toBeInTheDocument()
  })

  it("filters expenses without a cost item under Other even when Other has no items", async () => {
    const expense = {
      id: "supplies",
      version: "v1",
      amount: 1_250,
      date: "2026-11-20",
      description: "First aid kit",
    }
    renderPage({
      overview: answering({
        ...filled,
        categories: [
          ...filled.categories,
          { id: "other", name: "Other", plan: 0, paid: 1_250, forecast: 1_250, items: [] },
        ],
        unassignedExpenses: { categoryId: "other", paid: 1_250, expenses: [expense] },
        total: { plan: 57_000, paid: 1_250, forecast: 58_250 },
        result: { ...filled.result, costs: 58_250, paid: 1_250, balance: -58_250 },
      }),
    })
    const user = userEvent.setup()
    const table = within(await screen.findByRole("table"))
    const cards = within(screen.getByRole("group", { name: "Costs" }))
    const filter = screen.getByRole("combobox", { name: "Category" })

    await user.click(
      table.getByRole("button", { name: "Show expenses: Expenses without a cost item" }),
    )
    expect(table.getByText("First aid kit")).toBeInTheDocument()

    await user.click(filter)
    await user.click(await screen.findByRole("option", { name: "Other" }))
    expect(table.getByText("First aid kit")).toBeInTheDocument()
    expect(table.queryByText("Rent")).not.toBeInTheDocument()
    expect(texts(table.getAllByRole("row")).at(-1)).toBe(
      "Total in selectionCZK 0CZK 1,250CZK 1,250",
    )
    expect(cards.getByText("Total in selection")).toBeInTheDocument()
    expect(cards.getByText("Plan: CZK 0 · Paid: CZK 1,250")).toBeInTheDocument()
    expect(cards.getByText("First aid kit")).toBeInTheDocument()

    await user.click(filter)
    await user.click(await screen.findByRole("option", { name: "Venue" }))
    expect(table.getByText("Rent")).toBeInTheDocument()
    expect(table.queryByText("First aid kit")).not.toBeInTheDocument()
    expect(cards.queryByText("First aid kit")).not.toBeInTheDocument()
    expect(texts(table.getAllByRole("row")).at(-1)).toBe(
      "Total in selectionCZK 45,000CZK 0CZK 45,000",
    )
  })

  it("lists the same on a 360 px phone as cards with the plan and the total", async () => {
    window.innerWidth = 360
    renderPage({ overview: answering(filled) })

    const cards = within(await screen.findByRole("group", { name: "Costs" }))
    expect(cards.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
      "Venue",
      "Transport",
    ])
    expect(texts(cards.getAllByRole("listitem"))).toEqual([
      "RentCZK 45,000Plan: CZK 45,000 · Paid: CZK 0",
      "BusCZK 12,000Plan: CZK 12,000 · Paid: CZK 0",
    ])
    expect(cards.getByText("Plan: CZK 57,000 · Paid: CZK 0")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add item" }).parentElement).toHaveClass(
      "max-lg:*:w-full",
    )
  })

  it("speaks Czech with the copy of the design", async () => {
    await i18n.changeLanguage("cs")
    renderPage({ overview: answering(empty) })

    expect(await screen.findByRole("heading", { name: "Zatím žádné náklady" })).toBeVisible()
    expect(
      screen.getByText("Zapište plánované náklady akce, třeba pronájem nebo dopravu."),
    ).toBeVisible()
    expect(screen.getByRole("button", { name: "Přidat položku" })).toBeEnabled()
  })

  it("offers the only add button in the empty state", async () => {
    renderPage({ overview: answering(empty) })

    await screen.findByRole("heading", { name: "No costs yet" })
    expect(screen.getByRole("button", { name: "Add item" }).querySelectorAll("svg")).toHaveLength(1)
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    expect(screen.queryByText(/Items:/)).not.toBeInTheDocument()
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument()
  })

  it.each([false, true])(
    "shows the three costs actions directly on a phone (has reserve: %s)",
    async (hasReserve) => {
      const user = userEvent.setup()
      window.innerWidth = 360
      vi.stubGlobal("matchMedia", () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }))
      renderPage({
        overview: answering(hasReserve ? { ...empty, reserve: reserveOf(100) } : empty),
      })

      const record = await screen.findByRole("button", { name: "Record expense" })
      expect(record.querySelector("svg")).toBeNull()
      const secondary = record.parentElement!
      expect(secondary).toHaveClass("max-lg:flex-col")
      expect(secondary).not.toHaveClass("max-lg:hidden")
      expect(secondary.parentElement).toHaveClass("max-lg:flex-col", "print:hidden")
      expect(
        screen.getByRole("button", { name: "Manage categories" }).querySelector("svg"),
      ).toBeNull()
      expect(screen.getByRole("button", { name: "Add item" }).querySelectorAll("svg")).toHaveLength(
        1,
      )
      if (hasReserve) {
        expect(screen.queryByRole("button", { name: "More actions" })).toBeNull()
      } else {
        await user.click(screen.getByRole("button", { name: "More actions" }))
        expect(texts(await screen.findAllByRole("menuitem"))).toEqual(["Add reserve"])
        await user.keyboard("{Escape}")
      }
      await user.click(record)
      await screen.findByRole("dialog", { name: "Record expense" })
      await user.keyboard("{Escape}")
      await waitFor(() => expect(record).toHaveFocus())
    },
  )

  it("only offers Add reserve in the desktop menu while a reserve is missing", async () => {
    const user = userEvent.setup()
    renderPage({ overview: answering(filled) })
    await user.click(await screen.findByRole("button", { name: "More actions" }))
    const add = await screen.findByRole("menuitem", { name: "Add reserve" })
    expect(screen.getAllByRole("menuitem")).toHaveLength(1)
    await user.click(add)
    await screen.findByRole("dialog", { name: "Add reserve" })
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.getByRole("button", { name: "More actions" })).toHaveFocus())
  })

  it("omits the desktop toolbar menu when a reserve already exists", async () => {
    renderPage({ overview: answering({ ...filled, reserve: reserveOf(100) }) })
    await screen.findByRole("table")
    expect(screen.queryByRole("button", { name: "More actions" })).toBeNull()
    expect(screen.getByRole("button", { name: "Record expense" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Manage categories" })).toBeEnabled()
  })

  it("shows the skeleton with the add button while loading", async () => {
    renderPage({ overview: () => new Promise<Response>(() => undefined) })

    expect(await screen.findByRole("status")).toHaveTextContent("Loading…")
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add item" })).toBeEnabled()
  })

  it("shows a failed load and tries again", async () => {
    let calls = 0
    renderPage({
      overview: () => Promise.resolve(calls++ ? json(filled) : json({ code: "INTERNAL" }, 500)),
    })

    expect(await screen.findByRole("alert")).toHaveTextContent("The costs could not be loaded.")
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Add item" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Try again" }))

    expect(await screen.findByRole("table")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("asks for the name, the category and the amount and sends nothing", async () => {
    const fetch = renderPage({ overview: answering(empty) })
    const { user, dialog } = await openDialog()

    expect(dialog.getByRole("radio", { name: "Fixed amount" })).toBeChecked()
    expect(texts(dialog.getAllByRole("radio").map((radio) => radio.parentElement!))).toEqual([
      "Fixed amount",
      "Price × participants",
      "Price × quantity",
    ])
    expect(dialog.getByPlaceholderText("E.g. Venue rental")).toBeInTheDocument()
    expect(dialog.getByText("* Required fields.")).toBeInTheDocument()
    expect(footerButtonNames()).toEqual(["Cancel", "Add item"])
    await user.click(dialog.getByRole("button", { name: "Add item" }))

    expect(await dialog.findByText("Enter a name.")).toBeInTheDocument()
    expect(dialog.getByText("Choose a category.")).toBeInTheDocument()
    expect(dialog.getByText("Enter the amount in whole crowns, 0 or more.")).toBeInTheDocument()
    expect(dialog.getByLabelText("Name *")).toHaveAttribute("aria-invalid", "true")
    expect(fetch.mock.calls.every(([input]) => (input as Request).method === "GET")).toBe(true)
  })

  it.each(["-5", "10.5"])("refuses the amount %s", async (amount) => {
    renderPage({ overview: answering(empty) })
    const form = await openDialog()
    await fill(form, amount)
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))

    expect(
      await form.dialog.findByText("Enter the amount in whole crowns, 0 or more."),
    ).toBeInTheDocument()
  })

  it("separates thousands of a price while it is typed and sends the number", async () => {
    let sent: unknown
    renderPage({
      overview: answering(empty),
      create: (body) => {
        sent = body
        return Promise.resolve(json({ id: "bus" }, 201))
      },
    })
    const form = await openDialog()
    await fill(form, "45000")

    expect(form.dialog.getByLabelText("Amount (CZK) *")).toHaveValue("45,000")
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))

    await waitFor(() => expect(sent).toMatchObject({ amount: 45_000 }))
  })

  it("refuses a pasted decimal price instead of dropping its comma", async () => {
    renderPage({ overview: answering(empty) })
    const form = await openDialog()
    await fill(form, "45000")
    const price = form.dialog.getByLabelText("Amount (CZK) *")
    await form.user.tripleClick(price)
    await form.user.paste("10,5")

    expect(price).toHaveValue("10,5")
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))
    expect(
      await form.dialog.findByText("Enter the amount in whole crowns, 0 or more."),
    ).toBeInTheDocument()
  })

  it("keeps a comma typed over part of the price instead of saving 450", async () => {
    renderPage({ overview: answering(empty) })
    const form = await openDialog()
    await fill(form, "45000")
    const price = form.dialog.getByLabelText("Amount (CZK) *")
    // `,00` of „45,000“ selected, then a comma typed.
    act(() => {
      price.focus()
      ;(price as HTMLInputElement).setSelectionRange(2, 5)
    })
    await form.user.keyboard(",")

    expect(price).toHaveValue("45,0")
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))
    expect(
      await form.dialog.findByText("Enter the amount in whole crowns, 0 or more."),
    ).toBeInTheDocument()
  })

  it("limits the name to 200 characters and the amount to 100 million", async () => {
    let isSent = false
    renderPage({
      overview: answering(empty),
      create: () => {
        isSent = true
        return Promise.resolve(json({ id: "bus" }, 201))
      },
    })
    const form = await openDialog()
    expect(form.dialog.getByLabelText("Name *")).toHaveAttribute("maxlength", "200")
    await fill(form)
    const amount = form.dialog.getByLabelText("Amount (CZK) *")
    await form.user.clear(amount)
    await form.user.type(amount, "100000001")
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))

    expect(
      await form.dialog.findByText("Enter an amount of at most 100,000,000 CZK."),
    ).toBeInTheDocument()
    expect(isSent).toBe(false)
  })

  it("stays open and locked while sending, then shows the new item", async () => {
    const success = vi.spyOn(notify, "success")
    let isAdded = false
    let answer: () => void = () => undefined
    let sent: unknown
    renderPage({
      overview: () => Promise.resolve(json(isAdded ? filled : empty)),
      create: (body) => {
        sent = body
        return new Promise((resolve) => {
          answer = () => {
            isAdded = true
            resolve(json({ id: "bus" }, 201))
          }
        })
      },
    })
    const form = await openDialog()
    await fill(form)
    await form.user.tab()
    expect(form.dialog.getByLabelText("Amount (CZK) *")).toHaveValue("12,000")
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))

    const pending = await form.dialog.findByRole("button", { name: "Adding…" })
    expect(pending).toHaveAttribute("aria-busy", "true")
    expect(form.dialog.getByRole("button", { name: "Cancel" })).toBeDisabled()
    // Locked, without the grey look of disabled fields.
    const name = form.dialog.getByLabelText("Name *")
    expect(name.closest("fieldset")).toHaveAttribute("inert")
    expect(name).toBeEnabled()
    await form.user.keyboard("{Escape}")
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    await waitFor(() =>
      expect(sent).toEqual({
        name: "Bus",
        categoryId: "transport",
        calculation: "FIXED",
        amount: 12_000,
        quantity: null,
      }),
    )
    answer()

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(success).toHaveBeenCalledWith("Item added")
    const table = within(screen.getByRole("table"))
    expect(table.getByRole("row", { name: /^Bus/ })).toBeInTheDocument()
  })

  it("keeps the dialog with the translated error when the API refuses", async () => {
    renderPage({
      overview: answering(empty),
      create: () => Promise.resolve(json({ code: "FORBIDDEN" }, 403)),
    })
    const form = await openDialog()
    await fill(form)
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))

    expect(await form.dialog.findByRole("alert")).not.toBeEmptyDOMElement()
    expect(form.dialog.getByLabelText("Name *")).toHaveValue("Bus")
  })

  it("asks for another category when the chosen one is gone, keeping the rest", async () => {
    let isRemoved = false
    const create = vi.fn(() => {
      isRemoved = true
      return Promise.resolve(json({ code: "FORBIDDEN" }, 403))
    })
    renderPage({
      overview: answering(empty),
      create,
      list: () => (isRemoved ? categories.slice(0, 1) : categories),
    })
    const form = await openDialog()
    await fill(form)
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))

    expect(await form.dialog.findByText("Choose a category.")).toBeInTheDocument()
    expect(form.dialog.getByLabelText("Name *")).toHaveValue("Bus")
    await form.user.click(form.dialog.getByRole("button", { name: "Add item" }))
    expect(create).toHaveBeenCalledTimes(1)
  })
})

/** `filled` after „Bus“ moved to Venue and costs 15 000. */
const moved = {
  participantCount: 96,
  itemCount: 2,
  categories: [
    {
      id: "venue",
      name: "Venue",
      plan: 60_000,
      paid: 0,
      forecast: 60_000,
      items: [item("rent", "Rent", 45_000), item("bus", "Coach", 15_000)],
    },
  ],
  categorySummaries: [],
  unassignedExpenses: { categoryId: "other", paid: 0, expenses: [] },
  estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
  total: { plan: 60_000, paid: 0, forecast: 60_000 },
  incomes: [],
  result: {
    otherIncome: 0,
    collected: 0,
    expectedIncome: 0,
    expectedBalance: 0,
    costs: 60_000,
    paid: 0,
    remaining: 60_000,
    balance: -60_000,
    overpayments: 0,
  },
}

const writes = (fetch: ReturnType<typeof renderPage>) =>
  fetch.mock.calls.filter(([input]) => (input as Request).method !== "GET")

/** Opens the edit dialog of „Bus“ from its row menu. */
const openEdit = async () => {
  const user = userEvent.setup()
  const table = within(await screen.findByRole("table"))
  await user.click(table.getByRole("button", { name: "More actions: Bus" }))
  expect(texts(await screen.findAllByRole("menuitem"))).toEqual(["Edit", "Close item", "Delete"])
  await user.click(screen.getByRole("menuitem", { name: "Edit" }))
  return { user, dialog: within(await screen.findByRole("dialog", { name: "Edit item" })) }
}

const openDelete = async () => {
  const { user, dialog } = await openEdit()
  await user.click(dialog.getByRole("button", { name: "Delete item" }))
  return { user, dialog: within(await screen.findByRole("dialog", { name: "Delete item?" })) }
}

describe("CostsPage · changing an item", () => {
  const withoutBus = {
    ...filled,
    itemCount: 1,
    categories: filled.categories.filter(({ id }) => id !== "transport"),
    total: { plan: 45_000, paid: 0, forecast: 45_000 },
    result: { ...filled.result, costs: 45_000, remaining: 45_000, balance: -45_000 },
  }

  it("fills the edit dialog with the item, also before the categories arrive", async () => {
    renderPage({ overview: answering(filled) })
    const { dialog } = await openEdit()

    expect(screen.getByRole("dialog")).toHaveAccessibleDescription("Bus")
    expect(dialog.getByLabelText("Name *")).toHaveValue("Bus")
    expect(dialog.getByRole("combobox", { name: "Category *" })).toHaveTextContent("Transport")
    expect(dialog.getByRole("radio", { name: "Fixed amount" })).toBeChecked()
    expect(dialog.getByLabelText("Amount (CZK) *")).toHaveValue("12,000")
    expect(dialog.getByText("* Required fields.")).toBeInTheDocument()
    expect(footerButtonNames()).toEqual(["Delete item", "Cancel", "Save"])
  })

  it("opens the edit dialog from the menu of the card on a 360 px phone", async () => {
    window.innerWidth = 360
    renderPage({ overview: answering(filled) })
    const user = userEvent.setup()
    const cards = within(await screen.findByRole("group", { name: "Costs" }))

    const more = cards.getByRole("button", { name: "More actions: Bus" })
    expect(more).toHaveAttribute("data-size", "icon-sm")
    await user.click(more)
    const actions = await screen.findAllByRole("menuitem")
    expect(texts(actions)).toEqual(["Record expense", "Edit", "Close item", "Delete"])
    for (const action of actions) expect(action.querySelector("svg")).toBeNull()
    await user.click(screen.getByRole("menuitem", { name: "Edit" }))

    const dialog = within(await screen.findByRole("dialog", { name: "Edit item" }))
    expect(dialog.getByLabelText("Name *")).toHaveValue("Bus")
  })

  it("checks the changed item like a new one and sends nothing", async () => {
    const fetch = renderPage({ overview: answering(filled) })
    const { user, dialog } = await openEdit()
    await user.clear(dialog.getByLabelText("Name *"))
    await user.clear(dialog.getByLabelText("Amount (CZK) *"))
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "-5")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    expect(await dialog.findByText("Enter a name.")).toBeInTheDocument()
    expect(dialog.getByText("Enter the amount in whole crowns, 0 or more.")).toBeInTheDocument()
    expect(writes(fetch)).toEqual([])
  })

  it("stays locked while saving, then recounts the totals", async () => {
    const success = vi.spyOn(notify, "success")
    let isSaved = false
    let answer: () => void = () => undefined
    let sent: unknown
    renderPage({
      overview: () => Promise.resolve(json(isSaved ? moved : filled)),
      change: async (request) => {
        sent = [request.method, new URL(request.url).pathname, await request.json()]
        return new Promise((resolve) => {
          answer = () => {
            isSaved = true
            resolve(json({ id: "bus" }))
          }
        })
      },
    })
    const { user, dialog } = await openEdit()
    await user.clear(dialog.getByLabelText("Name *"))
    await user.type(dialog.getByLabelText("Name *"), "Coach")
    await user.click(dialog.getByRole("combobox", { name: "Category *" }))
    await user.click(await screen.findByRole("option", { name: "Venue" }))
    await user.clear(dialog.getByLabelText("Amount (CZK) *"))
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "15000")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() =>
      expect(dialog.getByRole("button", { name: "Save" })).toHaveAttribute("aria-busy", "true"),
    )
    expect(dialog.getByRole("button", { name: "Delete item" })).toBeDisabled()
    expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled()
    await waitFor(() =>
      expect(sent).toEqual([
        "PUT",
        expect.stringMatching(/\/events\/e1\/cost-items\/bus$/),
        {
          name: "Coach",
          categoryId: "venue",
          calculation: "FIXED",
          amount: 15_000,
          quantity: null,
        },
      ]),
    )
    answer()

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(success).toHaveBeenCalledWith("Item saved")
    const table = within(screen.getByRole("table"))
    expect(texts(table.getAllByRole("row"))).toEqual([
      "ItemCalculationPlanPaidIn the result",
      "VenueCZK 60,000",
      "RentFixed amountCZK 45,000CZK 0CZK 45,000",
      "CoachFixed amountCZK 15,000CZK 0CZK 15,000",
      "TotalCZK 60,000CZK 0CZK 60,000",
    ])
  })

  it("keeps the edit dialog with the translated error when the API refuses", async () => {
    renderPage({
      overview: answering(filled),
      change: () => Promise.resolve(json({ code: "FORBIDDEN" }, 403)),
    })
    const { user, dialog } = await openEdit()
    await user.click(dialog.getByRole("button", { name: "Save" }))

    expect(await dialog.findByRole("alert")).not.toBeEmptyDOMElement()
    expect(dialog.getByLabelText("Name *")).toHaveValue("Bus")
  })

  it("asks before deleting and deletes nothing on „Cancel“", async () => {
    const fetch = renderPage({ overview: answering(filled) })
    const { user, dialog } = await openDelete()

    expect(screen.getAllByRole("dialog")).toHaveLength(1)
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      "The item Bus will be permanently deleted.",
    )
    expect(footerButtonNames()).toEqual(["Cancel", "Delete"])
    await user.click(dialog.getByRole("button", { name: "Cancel" }))

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(writes(fetch)).toEqual([])
  })

  it("deletes the item once confirmed and recounts the totals", async () => {
    const success = vi.spyOn(notify, "success")
    let isDeleted = false
    const fetch = renderPage({
      overview: () => Promise.resolve(json(isDeleted ? withoutBus : filled)),
      change: () => {
        isDeleted = true
        return Promise.resolve(new Response(null, { status: 204 }))
      },
    })
    const { user, dialog } = await openDelete()
    await user.click(dialog.getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(writes(fetch).map(([input]) => (input as Request).method)).toEqual(["DELETE"])
    expect(success).toHaveBeenCalledWith("Item deleted")
    expect(screen.getByText("Items: 1")).toBeInTheDocument()
    expect(texts(within(screen.getByRole("table")).getAllByRole("row")).at(-1)).toBe(
      "TotalCZK 45,000CZK 0CZK 45,000",
    )
  })

  it("keeps all categories selected after deleting and re-adding the last item in a category", async () => {
    let overview = filled
    renderPage({
      overview: () => Promise.resolve(json(overview)),
      change: () => {
        overview = withoutBus
        return Promise.resolve(new Response(null, { status: 204 }))
      },
      create: () => {
        overview = filled
        return Promise.resolve(json({ id: "bus" }, 201))
      },
    })
    const user = userEvent.setup()
    const filter = await screen.findByRole("combobox", { name: "Category" })
    const table = within(screen.getByRole("table"))
    await user.click(filter)
    await user.click(await screen.findByRole("option", { name: "Transport" }))
    expect(filter).toHaveTextContent("Transport")
    expect(table.queryByText("Rent")).not.toBeInTheDocument()

    await user.click(table.getByRole("button", { name: "More actions: Bus" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))
    const confirmation = await screen.findByRole("dialog", { name: "Delete item?" })
    await user.click(within(confirmation).getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(confirmation).not.toBeInTheDocument())
    expect(filter).toHaveTextContent("All")
    expect(table.getByText("Rent")).toBeInTheDocument()
    expect(table.queryByText("Bus")).not.toBeInTheDocument()

    await user.click(await screen.findByRole("button", { name: "Add item" }))
    const form = await screen.findByRole("dialog", { name: "Add item" })
    const dialog = within(form)
    await fill({ user, dialog })
    await user.click(dialog.getByRole("button", { name: "Add item" }))

    await waitFor(() => expect(form).not.toBeInTheDocument())
    expect(table.getByText("Bus")).toBeInTheDocument()
    expect(filter).toHaveTextContent("All")
    expect(table.getByText("Rent")).toBeInTheDocument()
  })

  it("asks for the same confirmation from the row menu", async () => {
    const fetch = renderPage({ overview: answering(filled) })
    const user = userEvent.setup()
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Bus" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))

    expect(await screen.findByRole("dialog", { name: "Delete item?" })).toHaveAccessibleDescription(
      "The item Bus will be permanently deleted.",
    )
    expect(writes(fetch)).toEqual([])
  })

  it("keeps the confirmation with the error when deleting fails", async () => {
    renderPage({
      overview: answering(filled),
      change: () => Promise.resolve(json({ code: "FORBIDDEN" }, 403)),
    })
    const { user, dialog } = await openDelete()
    await user.click(dialog.getByRole("button", { name: "Delete" }))

    expect(await dialog.findByRole("alert")).not.toBeEmptyDOMElement()
    expect(dialog.getByRole("button", { name: "Delete" })).toBeEnabled()
  })

  it.each([
    ["Escape", async (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Escape}")],
    [
      "Cancel",
      async (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole("button", { name: "Cancel" })),
    ],
  ])("returns the focus to the row menu after %s", async (_, leave) => {
    renderPage({ overview: answering(filled) })
    const { user } = await openDelete()
    await leave(user)

    const menu = within(screen.getByRole("table")).getByRole("button", {
      name: "More actions: Bus",
    })
    await waitFor(() => expect(menu).toHaveFocus())
  })

  it("moves the focus to „Add item“ when the row is gone", async () => {
    let isDeleted = false
    renderPage({
      overview: () => Promise.resolve(json(isDeleted ? empty : filled)),
      change: () => {
        isDeleted = true
        return Promise.resolve(new Response(null, { status: 204 }))
      },
    })
    const { user, dialog } = await openDelete()
    await user.click(dialog.getByRole("button", { name: "Delete" }))

    await screen.findByRole("heading", { name: "No costs yet" })
    await waitFor(() => expect(screen.getByRole("button", { name: "Add item" })).toHaveFocus())
  })

  it("says the list may be out of date when it cannot be reloaded after a change", async () => {
    let reloads: "fail" | "work" = "work"
    const fetch = renderPage({
      overview: () =>
        Promise.resolve(reloads === "fail" ? json({ code: "INTERNAL" }, 500) : json(filled)),
      change: () => {
        reloads = "fail"
        return Promise.resolve(new Response(null, { status: 204 }))
      },
    })
    const { user, dialog } = await openDelete()
    await user.click(dialog.getByRole("button", { name: "Delete" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("The costs could not be loaded.")
    expect(screen.getByRole("table")).toBeInTheDocument()
    reloads = "work"
    await user.click(screen.getByRole("button", { name: "Try again" }))

    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument())
    expect(writes(fetch)).toHaveLength(1)
  })

  it("speaks Czech with the copy of the design", async () => {
    await i18n.changeLanguage("cs")
    renderPage({ overview: answering(filled) })
    const user = userEvent.setup()
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "Další akce: Bus" }))
    await user.click(await screen.findByRole("menuitem", { name: "Upravit" }))
    const edit = within(await screen.findByRole("dialog", { name: "Upravit položku" }))
    expect(footerButtonNames()).toEqual(["Smazat položku", "Zrušit", "Uložit"])
    await user.click(edit.getByRole("button", { name: "Smazat položku" }))

    expect(
      await screen.findByRole("dialog", { name: "Smazat položku?" }),
    ).toHaveAccessibleDescription("Položka Bus bude trvale smazána.")
    expect(footerButtonNames()).toEqual(["Zrušit", "Smazat"])
  })
})

const perParticipant = (participantCount: number) => ({
  ...item("food", "Meals", 2_090),
  calculation: "PER_PARTICIPANT",
  participantCount,
  plan: 2_090 * participantCount,
  forecast: 2_090 * participantCount,
})
const perCount = {
  ...item("lecturers", "Lecturers", 6_000),
  calculation: "PER_COUNT",
  quantity: 8,
  plan: 48_000,
  forecast: 48_000,
}
const calculated = (participantCount: number) => {
  const items = [perParticipant(participantCount), perCount]
  const total = items.reduce((sum, row) => sum + row.plan, 0)
  return {
    participantCount,
    itemCount: 2,
    categories: [{ id: "venue", name: "Venue", plan: total, paid: 0, forecast: total, items }],
    categorySummaries: [],
    unassignedExpenses: { categoryId: "other", paid: 0, expenses: [] },
    estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
    total: { plan: total, paid: 0, forecast: total },
    incomes: [],
    result: {
      otherIncome: 0,
      collected: 0,
      expectedIncome: 0,
      expectedBalance: 0,
      costs: total,
      paid: 0,
      remaining: total,
      balance: -total,
      overpayments: 0,
    },
  }
}
const plain = (element: HTMLElement) => element.textContent?.replaceAll("\u00a0", " ")

describe("CostsPage · calculated items", () => {
  it("shows the price, the count and the plan in the row", async () => {
    renderPage({ overview: answering(calculated(96)) })

    const table = within(await screen.findByRole("table"))
    expect(texts(table.getAllByRole("row")).slice(2)).toEqual([
      "MealsCZK 2,090 × 96CZK 200,640CZK 0CZK 200,640",
      "LecturersCZK 6,000 × 8CZK 48,000CZK 0CZK 48,000",
      "TotalCZK 248,640CZK 0CZK 248,640",
    ])
  })

  it("plans nothing without confirmed participations", async () => {
    renderPage({ overview: answering(calculated(0)) })

    const table = within(await screen.findByRole("table"))
    expect(texts(table.getAllByRole("row"))[2]).toBe("MealsCZK 2,090 × 0CZK 0CZK 0CZK 0")
  })

  it("shows the calculation on the cards of a 360 px phone", async () => {
    window.innerWidth = 360
    renderPage({ overview: answering(calculated(96)) })

    const cards = within(await screen.findByRole("group", { name: "Costs" }))
    expect(texts(cards.getAllByRole("listitem"))).toEqual([
      "MealsCZK 200,640CZK 2,090 × 96 · Plan: CZK 200,640 · Paid: CZK 0",
      "LecturersCZK 48,000CZK 6,000 × 8 · Plan: CZK 48,000 · Paid: CZK 0",
    ])
  })

  it("previews price × participants and sends it without a quantity", async () => {
    let sent: unknown
    renderPage({
      overview: answering(empty),
      create: (body) => {
        sent = body
        return Promise.resolve(json({ id: "food" }, 201))
      },
    })
    const form = await openDialog()
    const { user, dialog } = form
    expect(dialog.queryByRole("status")).not.toBeInTheDocument()
    await user.click(dialog.getByRole("radio", { name: "Price × participants" }))
    expect(dialog.queryByRole("status")).not.toBeInTheDocument()
    expect(dialog.queryByLabelText("Quantity *")).not.toBeInTheDocument()
    expect(
      dialog.getByText("Confirmed and archived applications in all terms."),
    ).toBeInTheDocument()
    await user.type(dialog.getByLabelText("Name *"), "Meals")
    await user.click(dialog.getByRole("combobox", { name: "Category *" }))
    await user.click(await screen.findByRole("option", { name: "Transport" }))
    await user.type(dialog.getByLabelText("Price per participant (CZK) *"), "2090")

    expect(plain(dialog.getByRole("status"))).toBe(
      "Confirmed participations: 96 · Plan: CZK 200,640",
    )
    await user.click(dialog.getByRole("button", { name: "Add item" }))

    await waitFor(() =>
      expect(sent).toEqual({
        name: "Meals",
        categoryId: "transport",
        calculation: "PER_PARTICIPANT",
        amount: 2_090,
        quantity: null,
      }),
    )
  })

  it("asks for a whole quantity, previews the product and sends it", async () => {
    let sent: unknown
    renderPage({
      overview: answering(empty),
      create: (body) => {
        sent = body
        return Promise.resolve(json({ id: "lecturers" }, 201))
      },
    })
    const { user, dialog } = await openDialog()
    await user.click(dialog.getByRole("radio", { name: "Price × quantity" }))
    await user.type(dialog.getByLabelText("Name *"), "Lecturers")
    await user.click(dialog.getByRole("combobox", { name: "Category *" }))
    await user.click(await screen.findByRole("option", { name: "Transport" }))
    const price = dialog.getByLabelText("Price per unit (CZK) *")
    const quantity = dialog.getByLabelText("Quantity *")
    const invalid = "Enter the quantity as a whole number, 0 or more."

    await user.type(price, "-1")
    for (const wrong of ["", "-2", "1.5"]) {
      await user.clear(quantity)
      if (wrong) await user.type(quantity, wrong)
      await user.click(dialog.getByRole("button", { name: "Add item" }))
      expect(await dialog.findByText(invalid)).toBeInTheDocument()
      expect(quantity).toHaveAttribute("aria-invalid", "true")
    }
    expect(dialog.getByText("Enter the amount in whole crowns, 0 or more.")).toBeInTheDocument()
    expect(dialog.queryByRole("status")).not.toBeInTheDocument()
    expect(sent).toBeUndefined()

    await user.clear(price)
    await user.type(price, "0")
    await user.clear(quantity)
    await user.type(quantity, "100001")
    expect(dialog.queryByRole("status")).not.toBeInTheDocument()
    await user.click(dialog.getByRole("button", { name: "Add item" }))
    expect(await dialog.findByText("Enter a quantity of at most 100,000.")).toBeInTheDocument()
    expect(sent).toBeUndefined()

    await user.clear(price)
    await user.type(price, "6000")
    await user.clear(quantity)
    await user.type(quantity, "0")
    expect(plain(dialog.getByRole("status"))).toBe("= CZK 0")
    await user.clear(quantity)
    await user.type(quantity, "8")
    expect(plain(dialog.getByRole("status"))).toBe("= CZK 48,000")
    await user.click(dialog.getByRole("button", { name: "Add item" }))

    await waitFor(() =>
      expect(sent).toEqual({
        name: "Lecturers",
        categoryId: "transport",
        calculation: "PER_COUNT",
        amount: 6_000,
        quantity: 8,
      }),
    )
  })

  it("keeps the typed price on a switch and ignores a hidden quantity", async () => {
    let sent: unknown
    renderPage({
      overview: answering(calculated(96)),
      change: async (request) => {
        sent = await request.json()
        return json({ id: "lecturers" })
      },
    })
    const user = userEvent.setup()
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Lecturers" }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit item" }))
    expect(dialog.getByRole("radio", { name: "Price × quantity" })).toBeChecked()
    expect(dialog.getByLabelText("Quantity *")).toHaveValue("8")
    await user.clear(dialog.getByLabelText("Quantity *"))
    await user.click(dialog.getByRole("radio", { name: "Fixed amount" }))

    expect(dialog.getByLabelText("Amount (CZK) *")).toHaveValue("6,000")
    expect(dialog.queryByLabelText("Quantity *")).not.toBeInTheDocument()
    expect(dialog.queryByRole("status")).not.toBeInTheDocument()
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() =>
      expect(sent).toMatchObject({ calculation: "FIXED", amount: 6_000, quantity: null }),
    )
  })

  it("remembers the price and quantity of each calculation and sends only the chosen one", async () => {
    let sent: unknown
    renderPage({
      overview: answering(calculated(96)),
      change: async (request) => {
        sent = await request.json()
        return json({ id: "lecturers" })
      },
    })
    const user = userEvent.setup()
    const table = within(await screen.findByRole("table"))
    await user.click(table.getByRole("button", { name: "More actions: Lecturers" }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit item" }))
    const choose = (name: string) => user.click(dialog.getByRole("radio", { name }))
    const retype = async (label: string, text: string) => {
      await user.clear(dialog.getByLabelText(label))
      await user.type(dialog.getByLabelText(label), text)
    }

    // A calculation with no price of its own keeps the one in the field (D-262).
    await choose("Fixed amount")
    expect(dialog.getByLabelText("Amount (CZK) *")).toHaveValue("6,000")
    await retype("Amount (CZK) *", "50000")
    await choose("Price × participants")
    expect(dialog.getByLabelText("Price per participant (CZK) *")).toHaveValue("50,000")
    await retype("Price per participant (CZK) *", "2090")

    await choose("Price × quantity")
    expect(dialog.getByLabelText("Price per unit (CZK) *")).toHaveValue("6,000")
    expect(dialog.getByLabelText("Quantity *")).toHaveValue("8")
    await retype("Price per unit (CZK) *", "7000")
    await retype("Quantity *", "10")

    await choose("Fixed amount")
    expect(dialog.getByLabelText("Amount (CZK) *")).toHaveValue("50,000")
    await choose("Price × quantity")
    expect(dialog.getByLabelText("Price per unit (CZK) *")).toHaveValue("7,000")
    expect(dialog.getByLabelText("Quantity *")).toHaveValue("10")
    await choose("Price × participants")
    expect(dialog.getByLabelText("Price per participant (CZK) *")).toHaveValue("2,090")
    expect(plain(dialog.getByRole("status"))).toBe(
      "Confirmed participations: 96 · Plan: CZK 200,640",
    )
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() =>
      expect(sent).toMatchObject({ calculation: "PER_PARTICIPANT", amount: 2_090, quantity: null }),
    )
  })

  it("checks the price again when a switch shows another one", async () => {
    renderPage({ overview: answering(empty) })
    const { user, dialog } = await openDialog()
    const invalid = "Enter the amount in whole crowns, 0 or more."
    await user.click(dialog.getByRole("radio", { name: "Price × quantity" }))
    await user.type(dialog.getByLabelText("Price per unit (CZK) *"), "100")
    await user.click(dialog.getByRole("radio", { name: "Fixed amount" }))
    await user.clear(dialog.getByLabelText("Amount (CZK) *"))
    await user.click(dialog.getByRole("button", { name: "Add item" }))
    expect(await dialog.findByText(invalid)).toBeInTheDocument()

    await user.click(dialog.getByRole("radio", { name: "Price × quantity" }))

    expect(dialog.getByLabelText("Price per unit (CZK) *")).toHaveValue("100")
    await waitFor(() => expect(dialog.queryByText(invalid)).not.toBeInTheDocument())

    // The empty price comes back with its error, without another attempt to save.
    await user.click(dialog.getByRole("radio", { name: "Fixed amount" }))

    expect(dialog.getByLabelText("Amount (CZK) *")).toHaveValue("")
    expect(await dialog.findByText(invalid)).toBeInTheDocument()
  })

  it("speaks Czech with the copy of the design", async () => {
    await i18n.changeLanguage("cs")
    renderPage({ overview: answering(calculated(96)) })
    const user = userEvent.setup()
    await screen.findByRole("table")
    await user.click(screen.getByRole("button", { name: "Přidat položku" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Přidat položku" }))
    await user.click(dialog.getByRole("radio", { name: "Cena × účastníci" }))
    await user.type(dialog.getByLabelText("Cena za účastníka (Kč) *"), "2090")

    expect(plain(dialog.getByRole("status"))).toBe("Potvrzené účasti: 96 · Plán: 200 640 Kč")
    expect(
      dialog.getByText("Potvrzené a archivované přihlášky ve všech termínech."),
    ).toBeInTheDocument()
    await user.click(dialog.getByRole("radio", { name: "Cena × počet" }))
    await user.type(dialog.getByLabelText("Počet *"), "8")
    // Grouped when the field was left.
    expect(dialog.getByLabelText("Cena za jednotku (Kč) *")).toHaveDisplayValue(/^2\s090$/)
    expect(plain(dialog.getByRole("status"))).toBe("= 16 720 Kč")
  })
})
