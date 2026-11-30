import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { notify } from "@/lib/notify"
import { footerButtonNames } from "@/test/dialog-footer"

import { CostsPage } from "@/features/economics/components/CostsPage"

const item = (id: string, name: string, amount: number) => ({
  id,
  name,
  calculation: "FIXED",
  amount,
  plan: amount,
  forecast: amount,
})
const empty = { itemCount: 0, categories: [], total: { plan: 0, forecast: 0 } }
const filled = {
  itemCount: 2,
  categories: [
    { id: "venue", name: "Venue", forecast: 45_000, items: [item("rent", "Rent", 45_000)] },
    { id: "transport", name: "Transport", forecast: 12_000, items: [item("bus", "Bus", 12_000)] },
  ],
  total: { plan: 57_000, forecast: 57_000 },
}
const categories = [
  { id: "venue", name: "Venue" },
  { id: "transport", name: "Transport" },
]

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })

/** The API of one event: `overview` answers the list, `create` a POST, `change` a PUT or DELETE. */
function renderPage({
  overview,
  create = () => Promise.resolve(json({ id: "bus" }, 201)),
  change = () => Promise.resolve(json({ id: "bus" })),
}: {
  overview: () => Promise<Response>
  create?: (body: unknown) => Promise<Response>
  change?: (request: Request) => Promise<Response>
}) {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "POST") return create(await request.json())
    if (request.method !== "GET") return change(request)
    return request.url.endsWith("/cost-categories") ? json(categories) : overview()
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CostsPage eventId="e1" />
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
  window.innerWidth = width
  await i18n.changeLanguage("en")
})

describe("CostsPage", () => {
  it("lists items under their categories with plan, „In the result“ and the total", async () => {
    renderPage({ overview: answering(filled) })

    const table = within(await screen.findByRole("table"))
    expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Item",
      "Calculation",
      "Plan",
      "In the result",
    ])
    expect(texts(table.getAllByRole("row"))).toEqual([
      "ItemCalculationPlanIn the result",
      "VenueCZK 45,000",
      "RentFixed amountCZK 45,000CZK 45,000",
      "TransportCZK 12,000",
      "BusFixed amountCZK 12,000CZK 12,000",
      "TotalCZK 57,000CZK 57,000",
    ])
    expect(screen.getByText("Items: 2")).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Costs" })).toBeChecked()
    expect(screen.getByRole("button", { name: "Add item" })).toBeEnabled()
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
      "RentCZK 45,000Fixed amount · Plan: CZK 45,000",
      "BusCZK 12,000Fixed amount · Plan: CZK 12,000",
    ])
    expect(cards.getByText("Plan: CZK 57,000")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add item" })).toHaveClass("max-md:w-full")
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
    expect(screen.getAllByRole("button", { name: "Add item" })).toHaveLength(1)
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    expect(screen.queryByText(/Items:/)).not.toBeInTheDocument()
  })

  it("shows the skeleton with the add button while loading", async () => {
    renderPage({ overview: () => new Promise<Response>(() => undefined) })

    expect(await screen.findByRole("status")).toHaveTextContent("Loading…")
    expect(screen.getByRole("button", { name: "Add item" })).toBeEnabled()
  })

  it("shows a failed load and tries again", async () => {
    let calls = 0
    renderPage({
      overview: () => Promise.resolve(calls++ ? json(filled) : json({ code: "INTERNAL" }, 500)),
    })

    expect(await screen.findByRole("alert")).toHaveTextContent("The costs could not be loaded.")
    expect(screen.queryByRole("button", { name: "Add item" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Try again" }))

    expect(await screen.findByRole("table")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("asks for the name, the category and the amount and sends nothing", async () => {
    const fetch = renderPage({ overview: answering(empty) })
    const { user, dialog } = await openDialog()

    expect(dialog.getByRole("radio", { name: "Fixed amount" })).toBeChecked()
    expect(dialog.getAllByRole("radio")).toHaveLength(1)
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
      expect(sent).toEqual({ name: "Bus", categoryId: "transport", amount: 12_000 }),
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
})

/** `filled` after „Bus“ moved to Venue and costs 15 000. */
const moved = {
  itemCount: 2,
  categories: [
    {
      id: "venue",
      name: "Venue",
      forecast: 60_000,
      items: [item("rent", "Rent", 45_000), item("bus", "Coach", 15_000)],
    },
  ],
  total: { plan: 60_000, forecast: 60_000 },
}

const writes = (fetch: ReturnType<typeof renderPage>) =>
  fetch.mock.calls.filter(([input]) => (input as Request).method !== "GET")

/** Opens the edit dialog of „Bus“ from its row menu. */
const openEdit = async () => {
  const user = userEvent.setup()
  const table = within(await screen.findByRole("table"))
  await user.click(table.getByRole("button", { name: "More actions: Bus" }))
  expect(texts(await screen.findAllByRole("menuitem"))).toEqual(["Edit", "Delete"])
  await user.click(screen.getByRole("menuitem", { name: "Edit" }))
  return { user, dialog: within(await screen.findByRole("dialog", { name: "Edit item" })) }
}

const openDelete = async () => {
  const { user, dialog } = await openEdit()
  await user.click(dialog.getByRole("button", { name: "Delete item" }))
  return { user, dialog: within(await screen.findByRole("dialog", { name: "Delete item?" })) }
}

describe("CostsPage · changing an item", () => {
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

  it("opens the edit dialog from the opened card on a 360 px phone", async () => {
    window.innerWidth = 360
    renderPage({ overview: answering(filled) })
    const user = userEvent.setup()
    const cards = within(await screen.findByRole("group", { name: "Costs" }))
    expect(cards.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument()

    const card = cards.getByRole("button", { name: /^Bus/ })
    await user.click(card)
    expect(card).toHaveAttribute("aria-expanded", "true")
    await user.click(cards.getByRole("button", { name: "Edit" }))

    const dialog = within(await screen.findByRole("dialog", { name: "Edit item" }))
    expect(dialog.getByLabelText("Name *")).toHaveValue("Bus")
    await user.click(dialog.getByRole("button", { name: "Cancel" }))
    // As drawn, the card is closed again.
    expect(card).toHaveAttribute("aria-expanded", "false")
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
        { name: "Coach", categoryId: "venue", amount: 15_000 },
      ]),
    )
    answer()

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(success).toHaveBeenCalledWith("Item saved")
    const table = within(screen.getByRole("table"))
    expect(texts(table.getAllByRole("row"))).toEqual([
      "ItemCalculationPlanIn the result",
      "VenueCZK 60,000",
      "RentFixed amountCZK 45,000CZK 45,000",
      "CoachFixed amountCZK 15,000CZK 15,000",
      "TotalCZK 60,000CZK 60,000",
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
    const rest = {
      itemCount: 1,
      categories: [filled.categories[0]],
      total: { plan: 45_000, forecast: 45_000 },
    }
    const fetch = renderPage({
      overview: () => Promise.resolve(json(isDeleted ? rest : filled)),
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
      "TotalCZK 45,000CZK 45,000",
    )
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
