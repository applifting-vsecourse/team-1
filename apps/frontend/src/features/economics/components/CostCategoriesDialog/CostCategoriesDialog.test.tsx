import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { footerButtonNames } from "@/test/dialog-footer"

import { CostsPage } from "@/features/economics/components/CostsPage"

const category = (id: string, name: string, defaultKey: string | null = null) => ({
  id,
  name,
  defaultKey,
  usedBy: null as { item: string; event: string } | null,
})
const venue = {
  ...category("venue", "Venue", "VENUE"),
  usedBy: { item: "Rent", event: "Summer camp" },
}
const food = category("food", "Food", "FOOD")
const other = category("other", "Other", "OTHER")
const insurance = category("insurance", "Insurance")

const overview = {
  participantCount: 0,
  itemCount: 1,
  categories: [
    {
      id: "venue",
      name: "Venue",
      plan: 1000,
      paid: 0,
      forecast: 1000,
      items: [
        {
          id: "rent",
          name: "Rent",
          calculation: "FIXED",
          amount: 1000,
          quantity: null,
          participantCount: null,
          plan: 1000,
          paid: 0,
          forecast: 1000,
          closed: false,
          saved: 0,
          expenses: [],
        },
      ],
    },
  ],
  unassignedExpenses: { categoryId: "other", paid: 0, expenses: [] },
  categorySummaries: [{ id: "venue", name: "Venue", forecast: 1000, paid: 0 }],
  estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
  total: { plan: 1000, paid: 0, forecast: 1000 },
  incomes: [],
  result: {
    otherIncome: 0,
    collected: 0,
    expectedIncome: 0,
    expectedBalance: 0,
    costs: 1000,
    paid: 0,
    remaining: 1000,
    balance: -1000,
    overpayments: 0,
  },
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
const refused = (code: string, params?: Record<string, string>) =>
  Promise.resolve(json({ code, params }, 409))
const done = () => Promise.resolve(new Response(null, { status: 204 }))

/** The API of one event: `list` answers the categories, `change` every write. */
function renderPage({
  costs = overview,
  list = () => Promise.resolve(json([venue, food, insurance, other])),
  change = done,
}: {
  costs?: unknown
  list?: () => Promise<Response>
  change?: (request: Request) => Promise<Response>
} = {}) {
  const writes: { method: string; path: string; body: string }[] = []
  const reads: string[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    const path = new URL(request.url).pathname.split("/events/e1/")[1]!
    if (request.method !== "GET") {
      writes.push({ method: request.method, path, body: await request.clone().text() })
      return change(request)
    }
    reads.push(path)
    return path === "cost-categories" ? list() : json(costs)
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
  return { writes, reads }
}

const openCategories = async () => {
  const user = userEvent.setup()
  await user.click((await screen.findAllByRole("button", { name: "Manage categories" }))[0]!)
  const dialog = within(await screen.findByRole("dialog", { name: "Cost categories" }))
  await dialog.findByRole("list")
  return { user, dialog }
}

const names = (dialog: Awaited<ReturnType<typeof openCategories>>["dialog"]) =>
  dialog.getAllByRole("listitem").map((row) => row.textContent?.replace(/Always last$/, ""))

const width = window.innerWidth

afterEach(async () => {
  window.innerWidth = width
  vi.restoreAllMocks()
  await i18n.changeLanguage("en")
})

describe("cost categories dialog (US-823)", () => {
  it("lists the event's categories, „Other“ without actions", async () => {
    renderPage()
    const { dialog } = await openCategories()

    expect(names(dialog)).toEqual(["Venue", "Food", "Insurance", "Other"])
    const rows = dialog.getAllByRole("listitem")
    expect(within(rows[3]!).queryByRole("button")).not.toBeInTheDocument()
    expect(within(rows[3]!).getByText("Always last")).toBeInTheDocument()
    expect(within(rows[1]!).getByRole("button", { name: "Edit category: Food" })).toBeEnabled()
    expect(within(rows[1]!).getByRole("button", { name: "Remove category: Food" })).toBeEnabled()
    expect(dialog.getByLabelText("New category")).toHaveAttribute("placeholder", "E.g. Insurance")
    expect(dialog.getByText("Applies to this event only.")).toBeInTheDocument()
    expect(footerButtonNames()).toEqual(["Close"])
  })

  it("is offered also above an empty list, and returns the focus there", async () => {
    renderPage({
      costs: {
        ...overview,
        itemCount: 0,
        categories: [],
        total: { plan: 0, paid: 0, forecast: 0 },
      },
    })
    await screen.findByRole("heading", { name: "No costs yet" })

    // The reserve menu is available even when Add item is in the empty state.
    expect(screen.getByRole("button", { name: "More actions" })).toHaveAttribute(
      "data-reserve-toolbar",
    )
    expect(screen.getAllByRole("button", { name: "Add item" })).toHaveLength(1)
    const manage = screen.getByRole("button", { name: "Manage categories" })
    expect(manage.previousElementSibling).toBe(
      screen.getByRole("button", { name: "Record expense" }),
    )

    const { user, dialog } = await openCategories()
    await user.click(dialog.getAllByRole("button", { name: "Close" })[0]!)

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(document.activeElement).toHaveAttribute("data-cost-categories"))
  })

  it("keeps all three actions visible on a phone with the reserve menu beside Add item", async () => {
    window.innerWidth = 360
    renderPage()

    // The primary button shows already while loading, the others with the data.
    const record = await screen.findByRole("button", { name: "Record expense" })
    const add = screen.getByRole("button", { name: "Add item" })
    const manage = screen.getByRole("button", { name: "Manage categories" })
    expect(add.nextElementSibling).toBe(screen.getByRole("button", { name: "More actions" }))
    expect(manage.previousElementSibling).toBe(record)
    for (const button of [record, manage, add]) expect(button).toHaveClass("max-lg:h-10")
    expect(add.parentElement!.parentElement).toHaveClass("max-lg:flex-col")
    expect(manage.parentElement).toHaveClass("max-lg:flex-col")
    expect(manage.parentElement!.parentElement).not.toHaveClass("max-lg:hidden")
  })

  it("adds a category, clears the field and reloads the lists", async () => {
    const { writes, reads } = renderPage()
    const { user, dialog } = await openCategories()
    const field = dialog.getByLabelText("New category")
    reads.length = 0

    await user.type(field, "  Gifts {Enter}")

    await waitFor(() => expect(field).toHaveValue(""))
    expect(writes).toEqual([
      { method: "POST", path: "cost-categories", body: JSON.stringify({ name: "Gifts" }) },
    ])
    expect(reads.sort()).toEqual(["cost-categories", "cost-items"])
  })

  it("asks for a name and shows a taken one under the field", async () => {
    const { writes } = renderPage({ change: () => refused("COST_CATEGORY_NAME_TAKEN") })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Add" }))
    expect(await dialog.findByText("Enter a name.")).toBeInTheDocument()
    expect(writes).toEqual([])

    await user.type(dialog.getByLabelText("New category"), "Food")
    await user.click(dialog.getByRole("button", { name: "Add" }))
    expect(await dialog.findByText("A category with this name already exists.")).toBeInTheDocument()
    expect(dialog.getByLabelText("New category")).toHaveValue("Food")
    expect(dialog.getByLabelText("New category")).toHaveAttribute("aria-invalid", "true")
  })

  it("renames in the row", async () => {
    const { writes } = renderPage({ change: () => Promise.resolve(json({ id: "food" })) })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))
    const field = dialog.getByLabelText("Category name: Food")
    expect(field).toHaveFocus()
    expect(field).toHaveValue("Food")
    await user.clear(field)
    await user.type(field, "Catering")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() =>
      expect(dialog.queryByRole("button", { name: "Save" })).not.toBeInTheDocument(),
    )
    expect(writes).toEqual([
      { method: "PUT", path: "cost-categories/food", body: JSON.stringify({ name: "Catering" }) },
    ])
    expect(dialog.getByRole("button", { name: "Edit category: Food" })).toHaveFocus()
  })

  it("keeps the row open with the error of a taken name", async () => {
    renderPage({ change: () => refused("COST_CATEGORY_NAME_TAKEN") })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))
    await user.type(dialog.getByLabelText("Category name: Food"), "s{Enter}")

    expect(await dialog.findByText("A category with this name already exists.")).toBeInTheDocument()
    expect(dialog.getByRole("button", { name: "Save" })).toBeEnabled()
  })

  it("sends nothing for an unchanged name, and Escape leaves only the row", async () => {
    const { writes } = renderPage()
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await user.click(await dialog.findByRole("button", { name: "Edit category: Food" }))
    await user.type(dialog.getByLabelText("Category name: Food"), "x{Escape}")

    expect(dialog.getByRole("button", { name: "Edit category: Food" })).toHaveFocus()
    expect(screen.getByRole("dialog", { name: "Cost categories" })).toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("keeps another row open when an earlier save ends", async () => {
    let answer: (response: Response) => void = () => undefined
    const { reads } = renderPage({
      change: () =>
        new Promise<Response>((resolve) => {
          answer = resolve
        }),
    })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))
    await user.type(dialog.getByLabelText("Category name: Food"), "s{Enter}")
    await user.click(dialog.getByRole("button", { name: "Edit category: Insurance" }))
    await user.type(dialog.getByLabelText("Category name: Insurance"), " draft")
    reads.length = 0
    answer(json({ id: "food" }))

    await waitFor(() => expect(reads).toContain("cost-categories"))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(dialog.getByLabelText("Category name: Insurance")).toHaveValue("Insurance draft")
    expect(dialog.getByLabelText("Category name: Insurance")).toHaveFocus()
  })

  it("leaves a row opened again alone when its earlier save ends", async () => {
    let answer: (response: Response) => void = () => undefined
    const { reads } = renderPage({
      change: () =>
        new Promise<Response>((resolve) => {
          answer = resolve
        }),
    })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))
    await user.type(dialog.getByLabelText("Category name: Food"), "s{Enter}")
    await user.keyboard("{Escape}")
    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))
    await user.type(dialog.getByLabelText("Category name: Food"), " draft")
    reads.length = 0
    answer(json({ id: "food" }))

    await waitFor(() => expect(reads).toContain("cost-categories"))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(dialog.getByLabelText("Category name: Food")).toHaveValue("Food draft")
  })

  it("keeps a typed rename over the removal of another category", async () => {
    const { writes } = renderPage()
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))
    await user.type(dialog.getByLabelText("Category name: Food"), " draft")
    await user.click(dialog.getByRole("button", { name: "Remove category: Insurance" }))

    await waitFor(() => expect(writes).toHaveLength(1))
    const back = within(await screen.findByRole("dialog", { name: "Cost categories" }))
    expect(back.getByLabelText("Category name: Food")).toHaveValue("Food draft")
  })

  it("removes a category whose item is gone since the list loaded", async () => {
    let calls = 0
    const { writes } = renderPage({
      list: () => Promise.resolve(json([calls++ ? { ...venue, usedBy: null } : venue, other])),
    })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Remove category: Venue" }))

    await waitFor(() =>
      expect(writes).toEqual([{ method: "DELETE", path: "cost-categories/venue", body: "" }]),
    )
  })

  it("says which item keeps a category and sends nothing", async () => {
    const { writes } = renderPage()
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Remove category: Venue" }))

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "The category Venue can't be removed, the item Rent in the event Summer camp uses it.",
    )
    expect(writes).toEqual([])
    // The next action takes the message away.
    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("removes an unused category at once, without asking", async () => {
    let isRemoved = false
    const { writes } = renderPage({
      list: () => Promise.resolve(json(isRemoved ? [venue, other] : [venue, insurance, other])),
      change: () => {
        isRemoved = true
        return done()
      },
    })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Remove category: Insurance" }))

    await waitFor(() => expect(names(dialog)).toEqual(["Venue", "Other"]))
    expect(writes).toEqual([{ method: "DELETE", path: "cost-categories/insurance", body: "" }])
    expect(screen.getAllByRole("dialog")).toHaveLength(1)
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument()
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("keeps the typed new name over a removal", async () => {
    renderPage()
    const { user, dialog } = await openCategories()

    await user.type(dialog.getByLabelText("New category"), "Gifts")
    await user.click(dialog.getByRole("button", { name: "Remove category: Insurance" }))

    const back = within(await screen.findByRole("dialog", { name: "Cost categories" }))
    expect(back.getByLabelText("New category")).toHaveValue("Gifts")
  })

  it("stays open while the removal is being sent", async () => {
    let answer: (response: Response) => void = () => undefined
    renderPage({
      change: () =>
        new Promise<Response>((resolve) => {
          answer = resolve
        }),
    })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Remove category: Insurance" }))
    await user.keyboard("{Escape}")
    await user.click(dialog.getAllByRole("button", { name: "Close" })[0]!)
    expect(screen.getByRole("dialog", { name: "Cost categories" })).toBeInTheDocument()
    expect(dialog.getByRole("list").closest("fieldset")).toHaveAttribute("inert")
    answer(new Response(null, { status: 204 }))
    await waitFor(() =>
      expect(dialog.getByRole("list").closest("fieldset")).not.toHaveAttribute("inert"),
    )
  })

  it("saves a renamed category with an icon button", async () => {
    renderPage()
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Edit category: Food" }))

    const save = dialog.getByRole("button", { name: "Save" })
    expect(save).toHaveAttribute("data-size", "icon")
    expect(save).toHaveTextContent("")
    expect(save.querySelector("svg")).toBeInTheDocument()
  })

  it("shows why the server kept a category used meanwhile", async () => {
    renderPage({
      change: () =>
        refused("COST_CATEGORY_IN_USE", { category: "Food", item: "Lunch", event: "Camp" }),
    })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Remove category: Food" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The category Food can't be removed, the item Lunch in the event Camp uses it.",
    )
    expect(screen.getByRole("dialog", { name: "Cost categories" })).toBeInTheDocument()
  })

  it("shows the loading and the failed load, and tries again", async () => {
    let answer: (response: Response) => void = () => undefined
    let calls = 0
    renderPage({
      list: () =>
        calls++
          ? Promise.resolve(json([other]))
          : new Promise<Response>((resolve) => {
              answer = resolve
            }),
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Manage categories" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Cost categories" }))

    expect(dialog.getByRole("status")).toHaveTextContent("Loading…")
    expect(dialog.queryByLabelText("New category")).not.toBeInTheDocument()
    answer(json({ code: "INTERNAL" }, 500))
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "The categories could not be loaded.",
    )
    await user.click(dialog.getByRole("button", { name: "Try again" }))

    expect(await dialog.findByLabelText("New category")).toBeInTheDocument()
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("speaks Czech with the copy of the design", async () => {
    await i18n.changeLanguage("cs")
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Spravovat kategorie" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Nákladové kategorie" }))

    expect(await dialog.findByLabelText("Nová kategorie")).toHaveAttribute(
      "placeholder",
      "Např. Pojištění",
    )
    expect(dialog.getByText("Platí jen pro tuto akci.")).toBeInTheDocument()
    await user.click(dialog.getByRole("button", { name: "Odebrat kategorii: Venue" }))
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "Kategorii Venue nejde odebrat, používá ji položka Rent v akci Summer camp.",
    )
  })
})

describe("reordering cost categories (US-957)", () => {
  it("saves a move from the keyboard, announces it, and reloads the overview", async () => {
    let isSaved = false
    const { writes, reads } = renderPage({
      list: () =>
        Promise.resolve(
          json(isSaved ? [food, venue, insurance, other] : [venue, food, insurance, other]),
        ),
      change: () => {
        isSaved = true
        return done()
      },
    })
    const { user, dialog } = await openCategories()
    const grip = dialog.getByRole("button", { name: "Reorder category: Venue" })
    reads.length = 0

    grip.focus()
    await user.keyboard("{Enter}")
    expect(await screen.findByRole("menuitem", { name: "Move up" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    await user.keyboard("{ArrowDown}{Enter}")

    expect(await dialog.findByText("Position of category Venue: 2")).toHaveAttribute(
      "role",
      "status",
    )
    expect(names(dialog)).toEqual(["Food", "Venue", "Insurance", "Other"])
    expect(writes).toEqual([
      {
        method: "PUT",
        path: "cost-categories/order",
        body: JSON.stringify({
          previous: ["venue", "food", "insurance"],
          ordered: ["food", "venue", "insurance"],
        }),
      },
    ])
    expect(reads.sort()).toEqual(["cost-categories", "cost-items"])
    await waitFor(() => expect(grip).toHaveFocus())
  })

  it("moves a row back and shows the refusal if the order could not be saved", async () => {
    let answer: (response: Response) => void = () => undefined
    renderPage({
      change: () =>
        new Promise<Response>((resolve) => {
          answer = resolve
        }),
    })
    const { user, dialog } = await openCategories()

    await user.click(dialog.getByRole("button", { name: "Reorder category: Insurance" }))
    expect(await screen.findByRole("menuitem", { name: "Move down" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    await user.click(screen.getByRole("menuitem", { name: "Move up" }))
    expect(names(dialog)).toEqual(["Venue", "Insurance", "Food", "Other"])

    answer(await refused("COST_CATEGORY_ORDER_CHANGED"))
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "The order could not be saved. The categories have changed.",
    )
    expect(names(dialog)).toEqual(["Venue", "Food", "Insurance", "Other"])
    expect(dialog.queryByText(/Position of category/)).not.toBeInTheDocument()
  })

  it("closes the menu on the second click of the handle", async () => {
    renderPage()
    const { user, dialog } = await openCategories()
    const grip = dialog.getByRole("button", { name: "Reorder category: Food" })

    await user.click(grip)
    expect(await screen.findByRole("menu")).toBeInTheDocument()
    await user.click(grip)

    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument())
  })

  // jsdom lays nothing out: stack the rows so the pointer can be over one of them.
  const stackRows = (dialog: Awaited<ReturnType<typeof openCategories>>["dialog"]) =>
    dialog.getAllByRole("listitem").forEach((row, index) => {
      vi.spyOn(row, "getBoundingClientRect").mockReturnValue(
        DOMRect.fromRect({ x: 0, y: index * 40, width: 200, height: 40 }),
      )
    })
  const pointerAt = (y: number) => ({ isPrimary: true, button: 0, clientX: 20, clientY: y })
  const startDrag = async (dialog: Awaited<ReturnType<typeof openCategories>>["dialog"]) => {
    stackRows(dialog)
    const grip = dialog.getByRole("button", { name: "Reorder category: Venue" })
    fireEvent.pointerDown(grip, pointerAt(20))
    fireEvent.pointerMove(document, pointerAt(60))
    // dnd-kit measures the drop targets after the drag starts.
    await waitFor(() => expect(grip.closest(".relative")).toBeInTheDocument())
  }

  it("saves a category dragged over another one", async () => {
    const { writes } = renderPage()
    const { dialog } = await openCategories()

    await startDrag(dialog)
    fireEvent.pointerMove(document, pointerAt(100))
    fireEvent.pointerUp(document, pointerAt(100))

    await waitFor(() => expect(writes).toHaveLength(1))
    // dnd-kit swallows clicks for 50 ms after a drag, also those of the next test.
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(JSON.parse(writes[0]!.body)).toEqual({
      previous: ["venue", "food", "insurance"],
      ordered: ["food", "insurance", "venue"],
    })
  })

  it("cancels a drag with Escape and keeps the dialog open", async () => {
    const { writes } = renderPage()
    const { user, dialog } = await openCategories()

    await startDrag(dialog)
    fireEvent.keyDown(document, { key: "Escape", code: "Escape" })
    fireEvent.pointerUp(document, pointerAt(100))

    expect(screen.getByRole("dialog", { name: "Cost categories" })).toBeInTheDocument()
    expect(writes).toEqual([])
    // Without a drag Escape closes again.
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })
})
