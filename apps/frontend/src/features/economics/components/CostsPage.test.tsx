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

/** The API of one event: `overview` answers the list, `create` a POST. */
function renderPage({
  overview,
  create = () => Promise.resolve(json({ id: "bus" }, 201)),
}: {
  overview: () => Promise<Response>
  create?: (body: unknown) => Promise<Response>
}) {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "POST") return create(await request.json())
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
