import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest"

import { i18n } from "@/i18n"
import { formatDate } from "@/lib/date"
import { formatDateInput, todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { footerButtonNames } from "@/test/dialog-footer"

import type { Expense } from "@/features/economics/api/costs"
import { CostsPage } from "@/features/economics/components/CostsPage"
import { draw, reserveOf } from "@/features/economics/lib/reserve.fixture"

const deposit = {
  id: "deposit",
  version: "v1",
  amount: 90_000,
  date: "2026-11-20",
  description: "Deposit",
  receipts: [],
}
const unnamed = {
  id: "unnamed",
  version: "v1",
  amount: 6_000,
  date: "2026-11-28",
  description: null,
  receipts: [],
}

/** The list of one item „Venue rental“ planned at 180 000 with these expenses. */
const overview = (...expenses: Expense[]) => {
  const paid = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const amounts = { plan: 180_000, paid, forecast: Math.max(180_000, paid) }
  return {
    participantCount: 0,
    itemCount: 1,
    categories: [
      {
        id: "venue",
        name: "Venue",
        ...amounts,
        items: [
          {
            id: "rent",
            name: "Venue rental",
            calculation: "FIXED",
            amount: 180_000,
            quantity: null,
            participantCount: null,
            ...amounts,
            closed: false,
            saved: 0,
            expenses,
          },
        ],
      },
    ],
    categorySummaries: [],
    unassignedExpenses: { categoryId: "other", paid: 0, expenses: [] as Expense[] },
    estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
    total: amounts,
    incomes: [],
    result: {
      otherIncome: 0,
      collected: 0,
      expectedIncome: 0,
      expectedBalance: 0,
      costs: amounts.forecast,
      paid: amounts.paid,
      remaining: amounts.forecast - amounts.paid,
      balance: -amounts.forecast,
      overpayments: 0,
    },
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })

/** The API of one event: the list is `state.list`, `write` answers everything else. */
function renderPage(
  list: ReturnType<typeof overview>,
  write: (request: Request, state: { list: unknown }) => Response | Promise<Response> = () =>
    Promise.resolve(json({ id: "x" })),
) {
  const state: { list: unknown } = { list }
  const writes: unknown[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "GET") {
      if (request.url.endsWith("/expenses/print/receipts/r1")) {
        const contentType =
          list.categories[0]?.items[0]?.expenses[0]?.receipts[0]?.contentType ?? "image/png"
        return new Response("receipt", { headers: { "Content-Type": contentType } })
      }
      return json(request.url.endsWith("/cost-categories") ? [] : state.list)
    }
    const contentType = request.headers.get("Content-Type")
    const body: unknown =
      request.body === null
        ? undefined
        : contentType?.startsWith("multipart/form-data")
          ? await request.clone().text()
          : await request.clone().json()
    writes.push([
      request.method,
      new URL(request.url).pathname.replace(/^.*\/events\/e1\//, ""),
      body,
    ])
    return write(request, state)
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

const texts = (elements: HTMLElement[]) =>
  elements.map((element) => element.textContent?.replaceAll("\u00a0", " "))

const findTable = async () => within(await screen.findByRole("table"))
const rows = () => texts(within(screen.getByRole("table")).getAllByRole("row"))

const expand = async () => {
  const user = userEvent.setup()
  const table = await findTable()
  await user.click(table.getByRole("button", { name: "Show expenses: Venue rental" }))
  return { user, table }
}

const openRecord = async () => {
  const user = userEvent.setup()
  const table = await findTable()
  await user.click(table.getByRole("button", { name: "Record expense: Venue rental" }))
  return { user, dialog: within(await screen.findByRole("dialog", { name: "Record expense" })) }
}

const width = window.innerWidth

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.innerWidth = width
  await i18n.changeLanguage("en")
})

describe("CostsPage · budget consumption", () => {
  it.each([
    { paid: 0, plan: 180_000, fill: 0, isOverPlan: false },
    { paid: 90_000, plan: 180_000, fill: 50, isOverPlan: false },
    { paid: 180_000, plan: 180_000, fill: 100, isOverPlan: false },
    { paid: 186_000, plan: 180_000, fill: 100, isOverPlan: true },
    { paid: 0, plan: 0, fill: 0, isOverPlan: false },
    { paid: 6_000, plan: 0, fill: 100, isOverPlan: true },
  ])("shows $paid of $plan on desktop", async ({ paid, plan, fill, isOverPlan }) => {
    const list = paid ? overview({ ...deposit, amount: paid }) : overview()
    list.categories[0]!.items[0]!.plan = plan
    renderPage(list)

    const table = await findTable()
    const meter = table.getByRole("meter", { name: "Budget consumption" })
    expect(meter).toHaveAttribute("aria-valuenow", String(fill))
    expect(meter).toHaveAttribute(
      "aria-valuetext",
      `Paid from plan: ${formatCzk(paid)} / ${formatCzk(plan)}`,
    )
    expect(meter.firstElementChild).toHaveStyle({ transform: `translateX(-${100 - fill}%)` })
    expect(meter.classList.contains("[&_[data-slot=progress-indicator]]:bg-field-error")).toBe(
      isOverPlan,
    )
    const warning = table.queryByRole("button", { name: /^Over plan: CZK\s6,000$/ })
    if (isOverPlan) {
      expect(warning).toBeVisible()
      const cells = within(table.getByRole("row", { name: /^Venue rental/ })).getAllByRole("cell")
      expect(cells[3]).toContainElement(meter)
      expect(cells[4]).toContainElement(warning)
      expect(cells[5]?.textContent).toBe(formatCzk(Math.max(180_000, paid)))
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
    } else {
      expect(warning).not.toBeInTheDocument()
    }
  })

  it("shows the amount on hover or keyboard focus and closes it with Escape", async () => {
    const user = userEvent.setup()
    renderPage(overview(deposit, { ...unnamed, amount: 96_000 }))

    const table = await findTable()
    const warning = table.getByRole("button", { name: /^Over plan: CZK\s6,000$/ })
    await user.hover(warning)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Over plan: CZK 6,000")
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument())

    // Reach the warning directly before the item actions in keyboard order.
    table.getByRole("button", { name: "Record expense: Venue rental" }).focus()
    await user.tab({ shift: true })
    expect(warning).toHaveFocus()
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Over plan: CZK 6,000")
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument())
  })

  it("announces amounts and opens the warning by touch without expanding the mobile card", async () => {
    const user = userEvent.setup()
    window.innerWidth = 360
    await i18n.changeLanguage("cs")
    renderPage(overview(deposit, { ...unnamed, amount: 96_000 }))

    const cards = within(await screen.findByRole("group", { name: "Náklady" }))
    const item = cards.getByRole("button", { name: /^Venue rental/ })
    const warningText = /Nad plán: 6\s000\sKč/
    expect(item).toHaveAccessibleDescription(
      /Plán: 180\s000\sKč · Zaplaceno: 186\s000\sKč Nad plán: 6\s000\sKč/,
    )
    const warning = cards.getByRole("button", { name: warningText })
    expect(warning.id).not.toBe("")
    expect(item.getAttribute("aria-describedby")?.split(" ")).toContain(warning.id)
    expect(cards.getAllByText(warningText)).toHaveLength(1)
    expect(warning).toContainElement(cards.getByText(warningText))
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
    await user.pointer({ keys: "[TouchA]", target: warning })
    expect(await screen.findByRole("tooltip")).toHaveTextContent(warningText)
    expect(item).toHaveAttribute("aria-expanded", "false")
    const meter = cards.getByRole("meter", { hidden: true })
    expect(meter).toHaveClass("[&_[data-slot=progress-indicator]]:bg-field-error")
    expect(item).not.toContainElement(meter)
  })
})

describe("CostsPage · expenses of an item", () => {
  it("shows „Paid“ and opens the item with its expenses and actions", async () => {
    renderPage(overview(deposit, unnamed))
    const user = userEvent.setup()
    const table = await findTable()
    const item = table.getByRole("row", { name: /^Venue rental/ })
    const nameCell = within(item).getByRole("cell", { name: "Venue rental" })
    await user.click(nameCell)

    const chevron = table.getByRole("button", { name: "Hide expenses: Venue rental" })
    expect(chevron).toHaveAttribute("aria-expanded", "true")
    expect(rows().slice(2)).toEqual([
      "Venue rentalFixed amountCZK 180,000CZK 96,000CZK 180,000",
      expect.stringContaining(`${formatDate("2026-11-20")}DepositCZK 90,000`),
      expect.stringContaining(`${formatDate("2026-11-28")}CZK 6,000`),
      // The room under the last expense.
      "",
      "TotalCZK 180,000CZK 96,000CZK 180,000",
    ])
    // An expense without a description is called by its day.
    expect(
      table.getByRole("button", { name: `Edit expense: ${formatDate("2026-11-28")}` }),
    ).toBeEnabled()
    expect(table.getByRole("button", { name: "Delete expense: Deposit" })).toBeEnabled()

    // The opened row still turns mint under the pointer.
    expect(chevron.closest("tr")).toHaveClass("has-aria-expanded:hover:bg-accent")

    await user.click(nameCell)
    expect(rows()).toHaveLength(4)
  })

  it("keeps the row controls independent and the disclosure keyboard accessible", async () => {
    renderPage(overview(deposit))
    const user = userEvent.setup()
    const table = await findTable()
    const toggle = table.getByRole("button", { name: "Show expenses: Venue rental" })

    await user.click(table.getByRole("button", { name: "Record expense: Venue rental" }))
    expect(await screen.findByRole("dialog", { name: "Record expense" })).toBeVisible()
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(toggle).toHaveAttribute("aria-expanded", "false")

    const menu = table.getByRole("button", { name: "More actions: Venue rental" })
    await user.click(menu)
    expect(await screen.findByRole("menu")).toBeVisible()
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    await user.click(screen.getByRole("menuitem", { name: "Edit" }))
    expect(await screen.findByRole("dialog", { name: "Edit item" })).toBeVisible()
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(toggle).toHaveAttribute("aria-expanded", "false")

    menu.focus()
    await user.tab()
    expect(toggle).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(table.getByText("Deposit")).toBeVisible()
    await user.keyboard(" ")
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(table.queryByText("Deposit")).not.toBeInTheDocument()
  })

  it("starts a new expense with the item, its amounts and today's date", async () => {
    renderPage(overview(deposit))
    const { dialog } = await openRecord()

    expect(texts([screen.getByRole("dialog")])[0]).toContain(
      "Venue rentalPlan CZK 180,000 · Paid CZK 90,000",
    )
    expect(dialog.getByLabelText("Amount (CZK) *")).toHaveValue("")
    expect(dialog.getByLabelText("Date *")).toHaveValue(formatDateInput(todayIsoInAppZone(), "en"))
    expect(dialog.getByLabelText("Description")).toHaveValue("")
    expect(dialog.getByText("* Required fields.")).toBeInTheDocument()
    expect(footerButtonNames()).toEqual(["Cancel", "Record expense"])
  })

  it("shows a receipt validation error and accepts a valid photo", async () => {
    renderPage(overview())
    const { user, dialog } = await openRecord()
    const input = dialog.getByLabelText("Receipts", { selector: "input" })
    expect(dialog.getByLabelText("Take a photo")).toHaveAttribute("capture", "environment")
    expect(dialog.getByLabelText("Take a photo")).toHaveAttribute("accept", "image/jpeg,image/png")
    const hint = "JPG, PNG or PDF · max. 5 MB"
    expect(dialog.getByText(hint)).toBeVisible()
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
      type: "image/png",
    })
    await user.upload(input, oversized)
    expect(dialog.getByRole("alert")).toHaveTextContent(
      "large.png: the file exceeds the 5 MB limit.",
    )
    const receipt = new File(["photo"], "receipt.png", { type: "image/png" })
    await user.upload(input, receipt)
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()
    expect(dialog.getByText("receipt.png")).toBeVisible()
  })

  it("validates dropped receipts like picked files and prevents the browser from opening them", async () => {
    renderPage(overview())
    const { dialog } = await openRecord()
    const field = dialog.getByRole("group", { name: "Upload receipts" })
    const dataTransfer = { types: ["Files"], files: [], dropEffect: "none" }

    expect(fireEvent.dragOver(field, { dataTransfer })).toBe(false)
    expect(dataTransfer.dropEffect).toBe("copy")
    expect(fireEvent.dragOver(field, { dataTransfer: { types: ["text/plain"] } })).toBe(true)

    const wrongType = new File(["text"], "notes.txt", { type: "text/plain" })
    expect(fireEvent.drop(field, { dataTransfer: { files: [wrongType] } })).toBe(false)
    expect(dialog.getByRole("alert")).toHaveTextContent("notes.txt: choose a JPG, PNG or PDF file.")

    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
      type: "image/png",
    })
    expect(fireEvent.drop(field, { dataTransfer: { files: [oversized] } })).toBe(false)
    expect(dialog.getByRole("alert")).toHaveTextContent(
      "large.png: the file exceeds the 5 MB limit.",
    )

    const photo = new File(["photo"], "receipt.png", { type: "image/png" })
    expect(fireEvent.drop(field, { dataTransfer: { files: [photo] } })).toBe(false)
    expect(dialog.getByText("receipt.png")).toBeVisible()
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("discards file drops outside the receipt field even while the expense is being saved", async () => {
    let finishWrite: (response: Response) => void = () => undefined
    renderPage(overview(), () => new Promise<Response>((resolve) => (finishWrite = resolve)))
    const { user, dialog } = await openRecord()
    const heading = dialog.getByRole("heading", { name: "Record expense" })
    const photo = new File(["photo"], "receipt.png", { type: "image/png" })
    const dataTransfer = { types: ["Files"], files: [photo], dropEffect: "copy" }

    expect(fireEvent.dragOver(heading, { dataTransfer })).toBe(false)
    expect(dataTransfer.dropEffect).toBe("none")
    expect(fireEvent.drop(heading, { dataTransfer })).toBe(false)
    expect(dialog.queryByText("receipt.png")).not.toBeInTheDocument()

    // The dimmed backdrop is outside the dialog's content.
    const backdrop = document.querySelector('[data-slot="dialog-overlay"]')!
    expect(fireEvent.dragOver(backdrop, { dataTransfer })).toBe(false)
    expect(fireEvent.drop(backdrop, { dataTransfer })).toBe(false)

    await user.type(dialog.getByLabelText("Amount (CZK) *"), "120")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))
    await waitFor(() => expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled())
    expect(fireEvent.drop(heading, { dataTransfer })).toBe(false)
    expect(dialog.queryByText("receipt.png")).not.toBeInTheDocument()

    finishWrite(json({ id: "x", forecastChange: 0 }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("keeps the existing receipt and prevents file navigation on a later drop", async () => {
    renderPage(overview())
    const { user, dialog } = await openRecord()
    const field = dialog.getByRole("group", { name: "Upload receipts" })
    const original = new File(["photo"], "original.jpg", { type: "image/jpeg" })
    await user.upload(dialog.getByLabelText("Receipts", { selector: "input" }), original)

    const replacement = new File(["photo"], "replacement.png", { type: "image/png" })
    const dataTransfer = { types: ["Files"], files: [replacement], dropEffect: "copy" }
    expect(fireEvent.dragOver(field, { dataTransfer })).toBe(false)
    expect(dataTransfer.dropEffect).toBe("none")
    expect(fireEvent.drop(field, { dataTransfer })).toBe(false)
    expect(dialog.getByText("original.jpg")).toBeVisible()
    expect(dialog.queryByText("replacement.png")).not.toBeInTheDocument()
    const attached = dialog.getByText("original.jpg")
    expect(fireEvent.drop(attached, { dataTransfer })).toBe(false)
    expect(dialog.queryByText("replacement.png")).not.toBeInTheDocument()
  })

  it("can save a new expense without the rejected optional receipt", async () => {
    const writes = renderPage(overview(), () =>
      Promise.resolve(json({ id: "x", forecastChange: 0 })),
    )
    const { user, dialog } = await openRecord()
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
      type: "image/png",
    })
    await user.upload(dialog.getByLabelText("Receipts", { selector: "input" }), oversized)
    expect(dialog.getByRole("alert")).toBeVisible()
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "120")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))
    await waitFor(() =>
      expect(writes).toEqual([
        [
          "POST",
          "cost-items/rent/expenses",
          {
            amount: 120,
            date: todayIsoInAppZone(),
            description: null,
            draftKey: expect.any(String) as string,
          },
        ],
      ]),
    )
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Record expense" })).not.toBeInTheDocument(),
    )
  })

  it("adds multiple picked receipts, rejects an invalid file, and removes only the chosen file", async () => {
    const append = vi.spyOn(FormData.prototype, "append")
    const writes = renderPage(overview(), () => json({ id: "new", forecastChange: 0 }))
    const { user, dialog } = await openRecord()
    const picker = dialog.getByLabelText("Receipts", { selector: "input" })
    expect(picker).toHaveAttribute("multiple")
    await user.upload(picker, [
      new File(["photo"], "receipt.png", { type: "image/png" }),
      new File(["photo"], "photo.jpg", { type: "image/jpeg" }),
      new File(["photo"], "keep.png", { type: "image/png" }),
      new File([], "broken.jpg", { type: "image/jpeg" }),
    ])

    expect(dialog.getByRole("alert")).toHaveTextContent(
      "broken.jpg: choose a JPG, PNG or PDF file.",
    )
    expect(dialog.queryByText("broken.jpg", { exact: true })).not.toBeInTheDocument()
    const remove = dialog.getByRole("button", { name: "Remove: receipt.png" })
    expect(remove).toHaveAttribute("data-variant", "ghost")
    await user.click(remove)
    expect(dialog.queryByText("receipt.png")).not.toBeInTheDocument()
    await waitFor(() => expect(dialog.getByRole("button", { name: /Add a photo/ })).toHaveFocus())
    expect(dialog.getByText("photo.jpg")).toBeVisible()
    expect(dialog.getByText("keep.png")).toBeVisible()

    await user.type(dialog.getByLabelText("Amount (CZK) *"), "120")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))
    await waitFor(() => expect(writes).toHaveLength(1))
    const [method, path, body] = writes[0] as [string, string, string]
    expect([method, path]).toEqual(["POST", "cost-items/rent/expenses"])
    expect(body.match(/name="receipts"; filename="[^"]+"/g)).toHaveLength(2)
    expect(append.mock.calls.filter(([name]) => name === "receipts")).toEqual([
      ["receipts", expect.objectContaining({ name: "photo.jpg" }), "photo.jpg"],
      ["receipts", expect.objectContaining({ name: "keep.png" }), "keep.png"],
    ])
  })

  it("bounds new receipts per save and allows another file after removing one", async () => {
    renderPage(overview())
    const { user, dialog } = await openRecord()
    const picker = dialog.getByLabelText("Receipts", { selector: "input" })
    const files = Array.from(
      { length: 11 },
      (_, i) => new File(["photo"], `receipt-${i}.png`, { type: "image/png" }),
    )
    await user.upload(picker, files)

    expect(dialog.getByRole("alert")).toHaveTextContent(
      "You can add up to 10 new receipts at a time.",
    )
    expect(dialog.getAllByRole("button", { name: /^Remove: receipt-/ })).toHaveLength(10)
    expect(dialog.queryByText("receipt-10.png")).not.toBeInTheDocument()

    await user.click(dialog.getByRole("button", { name: "Remove: receipt-0.png" }))
    await user.upload(picker, files[10]!)
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()
    expect(dialog.getByText("receipt-10.png")).toBeVisible()
  })

  it("saves removal of one stored receipt and keeps the others", async () => {
    const expense = {
      ...deposit,
      receipts: [
        { id: "r1", fileName: "receipt.png", contentType: "image/png" },
        { id: "r2", fileName: "photo.jpg", contentType: "image/jpeg" },
      ],
    }
    const writes = renderPage(overview(expense))
    const { user, table } = await expand()
    expect(table.getByRole("button", { name: "Receipts · Deposit" })).toBeVisible()
    await user.click(table.getByRole("button", { name: "Edit expense: Deposit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    expect(dialog.getByText("receipt.png")).toBeVisible()
    const remove = dialog.getByRole("button", { name: "Remove: receipt.png" })
    await user.click(remove)
    const confirmation = screen.getByRole("dialog", { name: "Remove receipt?" })
    expect(confirmation).toHaveAccessibleDescription(/receipt\.png/)
    await user.click(within(confirmation).getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(remove).toHaveFocus())
    expect(dialog.getByText("receipt.png")).toBeVisible()
    expect(writes).toEqual([])
    await user.click(remove)
    await user.click(screen.getByRole("button", { name: "Remove" }))
    expect(dialog.queryByText("receipt.png")).not.toBeInTheDocument()
    await waitFor(() => expect(dialog.getByRole("button", { name: /Add a photo/ })).toHaveFocus())
    expect(dialog.getByText("photo.jpg")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(writes).toEqual([
        [
          "PUT",
          "cost-items/rent/expenses/deposit",
          {
            amount: 90_000,
            date: "2026-11-20",
            description: "Deposit",
            originalVersion: deposit.version,
            removeReceiptIds: ["r1"],
          },
        ],
      ]),
    )
  })

  it("refreshes stale removals once and preserves the other edits and uploads", async () => {
    const initial = {
      ...deposit,
      receipts: [
        { id: "old", fileName: "old.png", contentType: "image/png" },
        { id: "current", fileName: "current.png", contentType: "image/png" },
      ],
    }
    const writes = renderPage(overview(initial), (_, state) => {
      if (writes.length === 1) {
        state.list = overview({ ...deposit, receipts: initial.receipts.slice(1) })
        return json({ code: "FORBIDDEN" }, 403)
      }
      return json({ id: "deposit" })
    })
    const { user, table } = await expand()
    await user.click(table.getByRole("button", { name: "Edit expense: Deposit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    for (const file of initial.receipts) {
      await user.click(dialog.getByRole("button", { name: "Remove: " + file.fileName }))
      await user.click(screen.getByRole("button", { name: "Remove" }))
    }
    await user.upload(
      dialog.getByLabelText("Receipts", { selector: "input" }),
      new File(["photo"], "keep.png", { type: "image/png" }),
    )
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(writes).toHaveLength(2)
    const [first, second] = writes.map((write) => (write as [string, string, string])[2])
    expect(first).toContain('"removeReceiptIds":["old","current"]')
    expect(second).toContain('"removeReceiptIds":["current"]')
    expect(second).toContain('"originalVersion":"v1"')
    expect(second).toContain("Content-Type: image/png")
    expect(second).toContain('"description":"Deposit"')
    expect(second?.match(/"receiptKeys":\[[^\]]+\]/)?.[0]).toEqual(
      first?.match(/"receiptKeys":\[[^\]]+\]/)?.[0],
    )
  })

  it("reuses upload keys after a lost response and keeps identical selections distinct", async () => {
    const writes = renderPage(overview(deposit), () =>
      writes.length === 1 ? json({ code: "INTERNAL_ERROR" }, 500) : json({ id: "deposit" }),
    )
    const { user, table } = await expand()
    await user.click(table.getByRole("button", { name: "Edit expense: Deposit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    const picker = dialog.getByLabelText("Receipts", { selector: "input" })
    const photo = new File(["photo"], "same.png", { type: "image/png" })
    await user.upload(picker, [photo, photo])
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await dialog.findByRole("alert")
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(writes).toHaveLength(2))
    const selections = writes.map((write) =>
      /"receiptKeys":\["([^"]+)","([^"]+)"\]/
        .exec((write as [string, string, string])[2])
        ?.slice(1),
    )
    expect(selections[0]).toHaveLength(2)
    expect(new Set(selections[0]).size).toBe(2)
    expect(selections[1]).toEqual(selections[0])
  })

  it("discards the last selection after losing an update response", async () => {
    const writes = renderPage(overview(deposit), () =>
      writes.length === 1 ? json({ code: "INTERNAL_ERROR" }, 500) : json({ id: "deposit" }),
    )
    const { user, table } = await expand()
    await user.click(table.getByRole("button", { name: "Edit expense: Deposit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    await user.upload(
      dialog.getByLabelText("Receipts", { selector: "input" }),
      new File(["photo"], "lost.png", { type: "image/png" }),
    )
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await dialog.findByRole("alert")
    const key = /"receiptKeys":\["([^"]+)"\]/.exec((writes[0] as [string, string, string])[2])?.[1]
    expect(key).toBeDefined()
    await user.click(dialog.getByRole("button", { name: "Remove: lost.png" }))
    await user.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(writes[1]).toEqual([
        "PUT",
        "cost-items/rent/expenses/deposit",
        expect.objectContaining({ removeReceiptKeys: [key] }),
      ]),
    )
  })

  it("keeps other draft changes when the server rejects an individual file", async () => {
    const append = vi.spyOn(FormData.prototype, "append")
    const expense = {
      ...deposit,
      receipts: [{ id: "stored", fileName: "old.png", contentType: "image/png" }],
    }
    const writes = renderPage(overview(expense), () =>
      writes.length === 1
        ? json({ code: "COST_RECEIPT_INVALID_TYPE", params: { fileName: "invalid.png" } }, 400)
        : json({ id: "deposit" }),
    )
    const { user, table } = await expand()
    await user.click(table.getByRole("button", { name: "Edit expense: Deposit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    const picker = dialog.getByLabelText("Receipts", { selector: "input" })

    await user.click(dialog.getByRole("button", { name: "Remove: old.png" }))
    await user.click(screen.getByRole("button", { name: "Remove" }))
    await user.upload(picker, [
      new File(["invalid bytes"], "invalid.png", { type: "image/png" }),
      new File(["photo"], "keep.png", { type: "image/png" }),
    ])
    await user.click(dialog.getByRole("button", { name: "Save" }))

    expect(await dialog.findByRole("alert")).toHaveTextContent("invalid.png:")
    expect(dialog.queryByText("old.png")).not.toBeInTheDocument()
    expect(dialog.getByText("keep.png")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Remove: invalid.png" }))
    expect(dialog.getByRole("button", { name: /Add a photo/ })).toHaveFocus()
    append.mockClear()
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(writes).toHaveLength(2))
    const [method, path, body] = writes[1] as [string, string, string]
    expect([method, path]).toEqual(["PUT", "cost-items/rent/expenses/deposit"])
    expect(body).toContain('"removeReceiptIds":["stored"]')
    expect(body.match(/name="receipts"; filename="[^"]+"/g)).toHaveLength(1)
    expect(append.mock.calls.filter(([name]) => name === "receipts")).toEqual([
      ["receipts", expect.objectContaining({ name: "keep.png" }), "keep.png"],
    ])
  })

  it("picks the day in a small calendar without the text under it", async () => {
    renderPage(overview())
    const { user, dialog } = await openRecord()
    await user.click(dialog.getByRole("button", { name: "Choose a date in the calendar" }))

    expect(await screen.findByRole("grid")).toBeInTheDocument()
    expect(document.querySelector('[data-slot="date-calendar"]')).toHaveClass("w-72")
    expect(document.querySelector('[data-slot="date-calendar"] [role="status"]')).toHaveClass(
      "sr-only",
    )
  })

  it.each(["", "0", "-5", "10.5"])("refuses the amount %j and sends nothing", async (amount) => {
    const writes = renderPage(overview())
    const { user, dialog } = await openRecord()
    if (amount) await user.type(dialog.getByLabelText("Amount (CZK) *"), amount)
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    expect(
      await dialog.findByText("Enter the amount in whole crowns, more than 0."),
    ).toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("allows 100 000 000 and refuses a crown more", async () => {
    const writes = renderPage(overview())
    const { user, dialog } = await openRecord()
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "100000001")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    expect(
      await dialog.findByText("Enter an amount of at most 100,000,000 CZK."),
    ).toBeInTheDocument()
    expect(writes).toEqual([])

    await user.clear(dialog.getByLabelText("Amount (CZK) *"))
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "100000000")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))
    await waitFor(() => expect(writes).toHaveLength(1))
  })

  it.each(["", "31/02/2026"])("refuses the date %j", async (date) => {
    const writes = renderPage(overview())
    const { user, dialog } = await openRecord()
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "1")
    await user.clear(dialog.getByLabelText("Date *"))
    if (date) await user.type(dialog.getByLabelText("Date *"), date)
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    expect(
      await dialog.findByText("Enter the date as DD/MM/YYYY, e.g. 04/05/2011."),
    ).toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it.each([
    [0, "Expense recorded · Event costs unchanged"],
    [6_000, "Expense recorded · Event costs +CZK 6,000"],
  ])(
    "locks while recording, then opens the item with the new expense (change %i)",
    async (forecastChange, toast) => {
      const success = vi.spyOn(notify, "success")
      let answer: () => void = () => undefined
      const writes = renderPage(
        overview(deposit),
        (_, state) =>
          new Promise((resolve) => {
            answer = () => {
              state.list = overview(deposit, unnamed)
              resolve(json({ id: "unnamed", forecastChange }, 201))
            }
          }),
      )
      const { user, dialog } = await openRecord()
      await user.type(dialog.getByLabelText("Amount (CZK) *"), "6000")
      await user.click(dialog.getByRole("button", { name: "Record expense" }))

      await waitFor(() =>
        expect(dialog.getByRole("button", { name: "Record expense" })).toHaveAttribute(
          "aria-busy",
          "true",
        ),
      )
      expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled()
      await waitFor(() =>
        expect(writes).toEqual([
          [
            "POST",
            "cost-items/rent/expenses",
            {
              amount: 6_000,
              date: todayIsoInAppZone(),
              description: null,
              draftKey: expect.any(String) as string,
            },
          ],
        ]),
      )
      answer()

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      expect(success).toHaveBeenCalledWith(expect.any(String))
      expect(success.mock.calls[0]![0].replaceAll("\u00a0", " ")).toBe(toast)
      expect(rows().at(-1)).toBe("TotalCZK 180,000CZK 96,000CZK 180,000")
      // The item opens; the new expense stands out only when pointed at.
      const added = within(screen.getByRole("table"))
        .getByRole("button", { name: `Edit expense: ${formatDate("2026-11-28")}` })
        .closest("tr")
      expect(added).toHaveClass("hover:bg-accent")
      expect(added).not.toHaveClass("bg-accent")
    },
  )

  it("keeps the dialog with the translated error when the API refuses", async () => {
    renderPage(overview(), () => Promise.resolve(json({ code: "COST_EXPENSE_DATE_INVALID" }, 400)))
    const { user, dialog } = await openRecord()
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
      type: "image/png",
    })
    await user.upload(dialog.getByLabelText("Receipts", { selector: "input" }), oversized)
    expect(dialog.getByRole("alert")).toBeVisible()
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "100")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "Enter the date as DD/MM/YYYY, e.g. 04/05/2011.",
    )
    expect(dialog.getByLabelText("Amount (CZK) *")).toHaveValue("100")
  })

  it("prefills the edit dialog, saves the change and recounts", async () => {
    const success = vi.spyOn(notify, "success")
    const writes = renderPage(overview(deposit), (_, state) => {
      state.list = overview({ ...deposit, amount: 186_000, description: "Rest" })
      return Promise.resolve(json({ id: "deposit" }))
    })
    const { user, table } = await expand()
    expect(screen.getByText("Paid CZK 90,000 · plan CZK 90,000")).toBeInTheDocument()
    await user.click(table.getByRole("button", { name: "Edit expense: Deposit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Edit expense" }))

    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(/Venue rental.*Plan.*Paid/)
    expect(dialog.getByLabelText("Amount (CZK) *")).toHaveValue("90,000")
    expect(dialog.getByLabelText("Date *")).toHaveValue("20/11/2026")
    expect(dialog.getByLabelText("Description")).toHaveValue("Deposit")
    expect(footerButtonNames()).toEqual(["Delete expense", "Cancel", "Save"])

    await user.clear(dialog.getByLabelText("Amount (CZK) *"))
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "186000")
    await user.clear(dialog.getByLabelText("Description"))
    await user.type(dialog.getByLabelText("Description"), " Rest ")
    await user.click(dialog.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(await screen.findByText("Paid CZK 186,000 · plan CZK 0")).toBeInTheDocument()
    expect(writes).toEqual([
      [
        "PUT",
        "cost-items/rent/expenses/deposit",
        {
          amount: 186_000,
          date: "2026-11-20",
          description: "Rest",
          originalVersion: deposit.version,
        },
      ],
    ])
    expect(success).toHaveBeenCalledWith("Expense saved")
    expect(rows().at(-1)).toBe("TotalCZK 180,000CZK 186,000CZK 186,000")
    expect(table.getByRole("button", { name: "Edit expense: Rest" })).toHaveFocus()
  })

  it("asks before deleting an expense; „Cancel“ deletes nothing", async () => {
    const writes = renderPage(overview(deposit, unnamed))
    const { user, table } = await expand()
    await user.click(table.getByRole("button", { name: "Delete expense: Deposit" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Delete expense?" }))

    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      /^The expense Deposit \(CZK\s90,000\) will be permanently deleted\.$/,
    )
    expect(footerButtonNames()).toEqual(["Cancel", "Delete"])
    await user.click(dialog.getByRole("button", { name: "Cancel" }))

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("deletes from the edit dialog once confirmed; the item stays open", async () => {
    const success = vi.spyOn(notify, "success")
    const writes = renderPage(overview(unnamed), (request, state) => {
      expect(new URL(request.url).searchParams.get("version")).toBe(unnamed.version)
      state.list = overview()
      return Promise.resolve(new Response(null, { status: 204 }))
    })
    const { user, table } = await expand()
    await user.click(
      table.getByRole("button", { name: `Edit expense: ${formatDate("2026-11-28")}` }),
    )
    await user.click(await screen.findByRole("button", { name: "Delete expense" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Delete expense?" }))
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      /^The expense \(CZK\s6,000\) will be permanently deleted\.$/,
    )
    await user.click(dialog.getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(writes).toEqual([["DELETE", "cost-items/rent/expenses/unnamed", undefined]])
    expect(success).toHaveBeenCalledWith("Expense deleted")
    expect(rows().slice(2)).toEqual([
      "Venue rentalFixed amountCZK 180,000CZK 0CZK 180,000",
      "No expenses yet",
      "TotalCZK 180,000CZK 0CZK 180,000",
    ])
  })

  it("says an opened item has no expenses, on the table and on the card", async () => {
    renderPage(overview())
    const { table } = await expand()
    expect(table.getByText("No expenses yet")).toBeInTheDocument()
    // The card of a phone says it shorter, as drawn.
    expect(screen.getByText("No expenses")).toBeInTheDocument()
  })

  const openItemDelete = async () => {
    const user = userEvent.setup()
    const table = await findTable()
    await user.click(table.getByRole("button", { name: "More actions: Venue rental" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))
    return { user, dialog: within(await screen.findByRole("dialog", { name: "Delete item?" })) }
  }
  it("says how many expenses are deleted with the item and for how much; „Cancel“ deletes nothing", async () => {
    const writes = renderPage(overview(deposit, unnamed))
    const { user, dialog } = await openItemDelete()

    expect(
      dialog.getByText(
        /^Its expenses will be deleted too: 2 \(total CZK\s96,000\)\. This can't be undone\.$/,
      ),
    ).toBeInTheDocument()
    expect(footerButtonNames()).toEqual(["Cancel", "Delete with expenses"])
    await user.click(dialog.getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(writes).toEqual([])
  })

  const openItemEdit = async () => {
    const user = userEvent.setup()
    const table = await findTable()
    await user.click(table.getByRole("button", { name: "More actions: Venue rental" }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }))
    const edit = within(await screen.findByRole("dialog", { name: "Edit item" }))
    return { user, table, edit }
  }

  it.each([true, false])(
    "counts an expense once when its source changes during item editing (now from reserve: %s)",
    async (isFromReserve) => {
      const expense = draw("d1", 80, "Repair", "rent")
      const ordinary = { ...overview({ ...expense, fromReserve: false }), reserve: reserveOf(100) }
      const drawn = { ...overview(), reserve: reserveOf(100, [expense]) }
      const list = isFromReserve ? ordinary : drawn
      renderPage(list)
      const { user, table, edit } = await openItemEdit()

      Object.assign(list, isFromReserve ? drawn : ordinary)
      window.dispatchEvent(new Event("visibilitychange"))
      await table.findByText(isFromReserve ? "Left: CZK 20" : "Left: CZK 100")
      await user.click(edit.getByRole("button", { name: "Delete item" }))

      const dialog = await screen.findByRole("dialog", { name: "Delete item?" })
      expect(dialog).toHaveAccessibleDescription(
        /Its expenses will be deleted too: 1 \(total CZK\s80\)/,
      )
    },
  )

  it("does not offer to delete a replacement item with the same name", async () => {
    const list = overview(deposit)
    const writes = renderPage(list)
    const { user, edit } = await openItemEdit()
    list.categories[0]!.items[0]!.id = "replacement"
    window.dispatchEvent(new Event("visibilitychange"))
    await waitFor(() =>
      expect(document.querySelector('[data-cost-item="replacement"]')).not.toBeNull(),
    )
    await user.click(edit.getByRole("button", { name: "Delete item" }))

    expect(screen.queryByRole("dialog")).toBeNull()
    expect(writes).toEqual([])
  })

  it("deletes the item with its expenses once confirmed", async () => {
    const success = vi.spyOn(notify, "success")
    const writes = renderPage(overview(deposit, unnamed))
    const { user, dialog } = await openItemDelete()
    await user.click(dialog.getByRole("button", { name: "Delete with expenses" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(writes).toEqual([["DELETE", "cost-items/rent", undefined]])
    expect(success).toHaveBeenCalledWith("Item deleted")
  })

  it("keeps the dialog of an item without expenses as it was", async () => {
    renderPage(overview())
    const { dialog } = await openItemDelete()

    expect(
      dialog.getByText("The item Venue rental will be permanently deleted."),
    ).toBeInTheDocument()
    expect(footerButtonNames()).toEqual(["Cancel", "Delete"])
  })

  it("sends what the dialog showed, so the server can tell when it is out of date", async () => {
    const urls: string[] = []
    renderPage(overview(deposit, unnamed), (request) => {
      urls.push(new URL(request.url).search)
      return Promise.resolve(new Response(null, { status: 204 }))
    })
    const { user, dialog } = await openItemDelete()
    await user.click(dialog.getByRole("button", { name: "Delete with expenses" }))

    await waitFor(() => expect(urls).toEqual(["?expenseCount=2&expenseTotal=96000"]))
  })

  it("shows the current expenses and asks again when they changed since the list was loaded", async () => {
    const urls: string[] = []
    renderPage(overview(), (request) => {
      urls.push(new URL(request.url).search)
      return Promise.resolve(
        urls.length === 1
          ? json(
              { code: "COST_ITEM_EXPENSES_CHANGED", params: { count: "3", total: "90000" } },
              409,
            )
          : new Response(null, { status: 204 }),
      )
    })
    const { user, dialog } = await openItemDelete()
    expect(footerButtonNames()).toEqual(["Cancel", "Delete"])
    await user.click(dialog.getByRole("button", { name: "Delete" }))

    expect(await dialog.findByText(/changed in the meantime/)).toBeInTheDocument()
    expect(
      dialog.getByText(/^Its expenses will be deleted too: 3 \(total CZK\s90,000\)/),
    ).toBeInTheDocument()
    expect(footerButtonNames()).toEqual(["Cancel", "Delete with expenses"])
    // Nothing was deleted yet: it takes a new confirmation with the current numbers.
    expect(urls).toEqual(["?expenseCount=0&expenseTotal=0"])

    await user.click(dialog.getByRole("button", { name: "Delete with expenses" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(urls).toEqual(["?expenseCount=0&expenseTotal=0", "?expenseCount=3&expenseTotal=90000"])
  })

  it("says why a closed item cannot be deleted", async () => {
    renderPage(overview(deposit), () => Promise.resolve(json({ code: "COST_ITEM_CLOSED" }, 409)))
    const { user, dialog } = await openItemDelete()
    await user.click(dialog.getByRole("button", { name: "Delete with expenses" }))

    expect(await dialog.findByText(/Reopen it first/)).toBeInTheDocument()
  })

  it("fits the delete dialog on a 360 px phone", async () => {
    window.innerWidth = 360
    renderPage(overview(deposit, unnamed))
    const user = userEvent.setup()
    const cards = within(await screen.findByRole("group", { name: "Costs" }))
    await user.click(cards.getByRole("button", { name: "More actions: Venue rental" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))

    const dialog = within(await screen.findByRole("dialog", { name: "Delete item?" }))
    expect(dialog.getByText(/^Its expenses will be deleted too: 2/)).toBeInTheDocument()
    expect(footerButtonNames()).toEqual(["Cancel", "Delete with expenses"])
  })

  it("lists the expenses on the card of a 360 px phone and records from its menu", async () => {
    window.innerWidth = 360
    renderPage(overview(deposit))
    const user = userEvent.setup()
    const cards = within(await screen.findByRole("group", { name: "Costs" }))

    await user.click(cards.getByRole("button", { name: /^Venue rental/ }))
    expect(cards.getByText("Deposit")).toBeInTheDocument()
    expect(cards.getByRole("button", { name: "Edit expense: Deposit" })).toBeEnabled()
    expect(cards.getByRole("button", { name: "Delete expense: Deposit" })).toBeEnabled()
    // The actions of an opened item are in its menu, as the frames draw it.
    expect(cards.queryByRole("button", { name: "Record expense" })).not.toBeInTheDocument()

    await user.click(cards.getByRole("button", { name: "More actions: Venue rental" }))
    expect(texts(await screen.findAllByRole("menuitem"))).toEqual([
      "Record expense",
      "Edit",
      "Close item",
      "Delete",
    ])
    await user.click(screen.getByRole("menuitem", { name: "Record expense" }))
    const dialog = await screen.findByRole("dialog", { name: "Record expense" })
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    // The card stays open behind and after the dialog.
    expect(cards.getByText("Deposit")).toBeInTheDocument()
  })

  it("speaks Czech with the copy of the design", async () => {
    await i18n.changeLanguage("cs")
    renderPage(overview(deposit))
    const user = userEvent.setup()
    const table = await findTable()
    expect(table.getByRole("columnheader", { name: "Zaplaceno" })).toBeInTheDocument()
    await user.click(table.getByRole("button", { name: "Rozbalit výdaje: Venue rental" }))

    await user.click(table.getByRole("button", { name: "Zapsat výdaj: Venue rental" }))
    const record = within(await screen.findByRole("dialog", { name: "Zapsat výdaj" }))
    expect(record.getByPlaceholderText("Např. Záloha")).toBe(record.getByLabelText("Popis"))
    expect(record.getByText("JPG, PNG nebo PDF · max. 5 MB")).toBeVisible()
    expect(footerButtonNames()).toEqual(["Zrušit", "Zapsat výdaj"])
    await user.click(record.getByRole("button", { name: "Zrušit" }))

    await user.click(table.getByRole("button", { name: "Upravit výdaj: Deposit" }))
    await screen.findByRole("dialog", { name: "Upravit výdaj" })
    expect(footerButtonNames()).toEqual(["Smazat výdaj", "Zrušit", "Uložit"])
    await user.click(screen.getByRole("button", { name: "Smazat výdaj" }))

    expect(
      await screen.findByRole("dialog", { name: "Smazat výdaj?" }),
    ).toHaveAccessibleDescription(/^Výdaj Deposit \(90\s000\sKč\) bude trvale smazán\.$/)
    expect(footerButtonNames()).toEqual(["Zrušit", "Smazat"])
  })
})

describe("CostsPage · closing an item (D-212)", () => {
  /** Plan 5 000, paid 4 590, closed: counts 4 590 and saved 410. */
  const closedList = (receiptFileName?: string) => {
    const list = overview({
      id: "print",
      version: "v1",
      amount: 4_590,
      date: "2026-11-25",
      description: "Print",
      receipts: receiptFileName
        ? [
            {
              id: "r1",
              fileName: receiptFileName,
              contentType: receiptFileName.endsWith(".pdf") ? "application/pdf" : "image/png",
            },
          ]
        : [],
    })
    const item = list.categories[0]!.items[0]!
    Object.assign(item, {
      plan: 5_000,
      amount: 5_000,
      paid: 4_590,
      forecast: 4_590,
      closed: true,
      saved: 410,
    })
    return list
  }

  it("shows the badge and the saving, takes the record button and the expense actions away", async () => {
    renderPage(closedList())
    const { table } = await expand()
    expect(table.getByText("Closed")).toBeInTheDocument()
    expect(table.getByText("Saved: CZK 410")).toBeInTheDocument()
    expect(table.queryByRole("button", { name: "Record expense: Venue rental" })).toBeNull()
    expect(table.queryByRole("button", { name: "Edit expense: Print" })).toBeNull()
    expect(table.queryByRole("button", { name: "Delete expense: Print" })).toBeNull()
  })

  it.each([
    { layout: "desktop", viewport: 1440 },
    { layout: "mobile", viewport: 360 },
  ])("previews the receipt of a closed item on $layout", async ({ viewport }) => {
    window.innerWidth = viewport
    const receiptUrl = "blob:receipt"
    const revokeObjectURL = vi.fn()
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = vi.fn(() => receiptUrl)
        static revokeObjectURL = revokeObjectURL
      },
    )
    renderPage(closedList("receipt.png"))

    const user = userEvent.setup()
    const rows =
      viewport === 360
        ? within(await screen.findByRole("group", { name: "Costs" }))
        : await findTable()
    const expandName = viewport === 360 ? /^Venue rental/ : "Show expenses: Venue rental"
    await user.click(rows.getByRole("button", { name: expandName }))
    expect(rows.queryByRole("button", { name: "Edit expense: Print" })).not.toBeInTheDocument()
    expect(rows.queryByRole("button", { name: "Delete expense: Print" })).not.toBeInTheDocument()
    await user.click(rows.getByRole("button", { name: "Receipt · Print" }))

    const dialog = within(await screen.findByRole("dialog", { name: "Receipt · Print" }))
    expect(await dialog.findByRole("img", { name: "receipt.png" })).toHaveAttribute(
      "src",
      receiptUrl,
    )
    const open = dialog.getByRole("link", { name: "Open in a new tab" })
    expect(open).toHaveAttribute("target", "_blank")
    expect(open).toHaveAttribute(
      "href",
      expect.stringMatching(/\/events\/e1\/expenses\/print\/receipts\/r1$/),
    )
    expect(dialog.getByRole("button", { name: "Download" })).toBeEnabled()
    await user.keyboard("{Escape}")
    expect(revokeObjectURL).toHaveBeenCalledWith(receiptUrl)
  })

  it("lets an organizer open a PDF receipt from the expense dialog", async () => {
    renderPage(closedList("invoice.pdf"))
    const { user, table } = await expand()
    await user.click(table.getByRole("button", { name: "Receipt · Print" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Receipt · Print" }))
    const link = await dialog.findByRole("link", { name: "Open PDF in a new tab" })
    expect(link).toHaveAttribute(
      "href",
      expect.stringMatching(/\/events\/e1\/expenses\/print\/receipts\/r1$/),
    )
    expect(link).toHaveAttribute("target", "_blank")
    expect(dialog.queryByRole("img", { name: "invoice.pdf" })).not.toBeInTheDocument()
  })

  it("lets the phone's card toggle describe the closed state and the saving", async () => {
    renderPage(closedList())
    await findTable()
    const described = Array.from(document.querySelectorAll("[aria-describedby]")).map((toggle) =>
      toggle
        .getAttribute("aria-describedby")!
        .split(" ")
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" | "),
    )
    expect(described).toContainEqual(
      expect.stringMatching(/^Closed \| .*Plan.* \| Saved: CZK.410$/),
    )
  })

  it("offers only „Reopen item“ and reports the change returned by the server", async () => {
    const writes = renderPage(closedList(), () => json({ forecastChange: 410 }))
    const user = userEvent.setup()
    const table = await findTable()
    await user.click(table.getByRole("button", { name: "More actions: Venue rental" }))
    expect(texts(await screen.findAllByRole("menuitem"))).toEqual(["Reopen item"])
    const success = vi.spyOn(notify, "success")
    await user.click(screen.getByRole("menuitem", { name: "Reopen item" }))
    await waitFor(() => {
      expect(writes).toEqual([["POST", "cost-items/rent/reopen", undefined]])
    })
    await waitFor(() => {
      expect(success).toHaveBeenCalledWith("Item reopened · Event costs +CZK 410")
    })
  })

  it("reports the server change when another organizer moves an expense before closing", async () => {
    const list = overview({
      id: "print",
      version: "v1",
      amount: 4_590,
      date: "2026-11-25",
      description: "Print",
      receipts: [],
    })
    Object.assign(list.categories[0]!.items[0]!, { plan: 5_000, amount: 5_000, forecast: 5_000 })
    const writes = renderPage(list, () => json({ forecastChange: -20 }))
    const user = userEvent.setup()
    const table = await findTable()
    await user.click(table.getByRole("button", { name: "More actions: Venue rental" }))
    const success = vi.spyOn(notify, "success")
    await user.click(await screen.findByRole("menuitem", { name: "Close item" }))
    await waitFor(() => {
      expect(writes).toEqual([["POST", "cost-items/rent/close", undefined]])
    })
    await waitFor(() => {
      expect(success).toHaveBeenCalledWith("Item closed · Event costs −CZK 20")
    })
  })

  it("reports no change when another organizer has already reopened the item", async () => {
    const user = userEvent.setup()
    const success = vi.spyOn(notify, "success")
    renderPage(closedList(), () => json({ forecastChange: 0 }))
    const table = await findTable()
    await user.click(table.getByRole("button", { name: "More actions: Venue rental" }))
    await user.click(await screen.findByRole("menuitem", { name: "Reopen item" }))
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Item reopened · Event costs unchanged"),
    )
  })
})

describe("CostsPage · unassigned expenses", () => {
  const supplies = {
    id: "supplies",
    version: "v1",
    receipts: [],
    amount: 1_250,
    date: "2026-11-22",
    description: "First aid kit",
  }
  const unassignedOverview = (expenses: Expense[] = []) => {
    const paid = expenses.reduce((sum, expense) => sum + expense.amount, 0)
    return {
      ...overview(),
      itemCount: 0,
      categories: expenses.length
        ? [{ id: "other", name: "Other", plan: 0, paid, forecast: paid, items: [] }]
        : [],
      categorySummaries: [],
      unassignedExpenses: { categoryId: "other", paid, expenses },
      estimate: { averagePrice: null, priceSource: "TERMS", capacity: 0 },
      total: { plan: 0, paid, forecast: paid },
    }
  }

  it("starts from an empty budget, defaults to no item and opens the saved expense", async () => {
    const writes = renderPage(unassignedOverview(), (_request, state) => {
      state.list = unassignedOverview([supplies])
      return json({ id: supplies.id, forecastChange: supplies.amount }, 201)
    })
    const user = userEvent.setup()
    const trigger = await screen.findByRole("button", { name: "Record expense" })
    await user.click(trigger)
    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.getByRole("combobox", { name: "Cost item *" })).toHaveTextContent("No cost item")
    expect(dialog.queryByLabelText(/category/i)).not.toBeInTheDocument()
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "1250")
    await user.type(dialog.getByLabelText("Description"), supplies.description)
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    const table = await findTable()
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })
    expect(
      table.getByRole("button", { name: "Hide expenses: Expenses without a cost item" }),
    ).toHaveAttribute("aria-expanded", "true")
    expect(table.getByText("First aid kit")).toBeInTheDocument()
    expect(writes).toEqual([
      [
        "POST",
        "expenses",
        {
          amount: 1_250,
          date: todayIsoInAppZone(),
          description: "First aid kit",
          draftKey: expect.any(String) as string,
        },
      ],
    ])
    expect(rows().at(-1)).toBe("TotalCZK 0CZK 1,250CZK 1,250")
  })

  it("can record to a chosen cost item from the same toolbar dialog", async () => {
    const writes = renderPage(overview(), (_request, state) => {
      state.list = overview(supplies)
      return json({ id: supplies.id, forecastChange: 0 }, 201)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Record expense" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Cost item *" }))
    await user.click(await screen.findByRole("option", { name: "Venue rental" }))
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "1250")
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })
    expect(writes).toEqual([
      [
        "POST",
        "cost-items/rent/expenses",
        {
          amount: 1_250,
          date: todayIsoInAppZone(),
          description: null,
          draftKey: expect.any(String) as string,
        },
      ],
    ])
    expect(
      (await findTable()).getByRole("button", { name: "Hide expenses: Venue rental" }),
    ).toHaveAttribute("aria-expanded", "true")
  })

  it.each(["picker", "drop"])("uploads a PDF with an unassigned expense via %s", async (source) => {
    const receipt = new File(["%PDF-1.4\n"], "receipt.pdf", { type: "application/pdf" })
    const writes = renderPage(unassignedOverview(), (_request, state) => {
      state.list = unassignedOverview([
        {
          ...supplies,
          receipts: [{ id: "r1", fileName: receipt.name, contentType: receipt.type }],
        },
      ])
      return json({ id: supplies.id, forecastChange: supplies.amount }, 201)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Record expense" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.type(dialog.getByLabelText("Amount (CZK) *"), "1250")
    await user.type(dialog.getByLabelText("Description"), supplies.description)
    if (source === "picker") {
      await user.upload(dialog.getByLabelText("Receipts", { selector: "input" }), receipt)
    } else {
      fireEvent.drop(dialog.getByRole("group", { name: "Upload receipts" }), {
        dataTransfer: { files: [receipt] },
      })
    }
    await user.click(dialog.getByRole("button", { name: "Record expense" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    const table = await findTable()
    expect(await table.findByRole("button", { name: "Receipt · First aid kit" })).toBeVisible()
    expect(writes).toHaveLength(1)
    const [method, path, body] = writes[0] as [string, string, string]
    expect([method, path]).toEqual(["POST", "expenses"])
    expect(body).toMatch(/name="receipts"; filename="[^"]+"/)
    expect(body).toContain("Content-Type: application/pdf")
    const payload = /name="payload"\s+(\{[^\r\n]+\})/.exec(body)?.[1]
    expect(JSON.parse(payload ?? "null")).toEqual({
      amount: 1_250,
      date: todayIsoInAppZone(),
      description: supplies.description,
      receiptKeys: [expect.any(String)],
      draftKey: expect.any(String) as string,
    })
  })

  it("does not offer a closed item in the toolbar dialog", async () => {
    const list = overview()
    Object.assign(list.categories[0]!.items[0]!, { closed: true, saved: 0 })
    renderPage(list)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Record expense" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Cost item *" }))
    expect(screen.queryByRole("option", { name: "Venue rental" })).not.toBeInTheDocument()
  })

  it("opens and closes the unassigned expenses by a click on their row", async () => {
    renderPage(unassignedOverview([supplies]))
    const user = userEvent.setup()
    const table = await findTable()
    const cell = table.getByRole("cell", { name: "Expenses without a cost item" })
    const chevron = () =>
      table.getByRole("button", { name: /expenses: Expenses without a cost item$/ })

    await user.click(cell)
    expect(table.getByText("First aid kit")).toBeInTheDocument()
    expect(chevron()).toHaveAttribute("aria-expanded", "true")

    await user.click(cell)
    expect(table.queryByText("First aid kit")).not.toBeInTheDocument()
    expect(chevron()).toHaveAttribute("aria-expanded", "false")

    // The keyboard goes through the chevron, and the row menu does not open the row.
    chevron().focus()
    await user.keyboard("{Enter}")
    expect(table.getByText("First aid kit")).toBeInTheDocument()
    await user.keyboard("{Enter}")
    await user.click(
      table.getByRole("button", { name: "More actions: Expenses without a cost item" }),
    )
    await user.keyboard("{Escape}")
    expect(table.queryByText("First aid kit")).not.toBeInTheDocument()
  })

  it.each([
    { row: "Venue rental", expense: "Deposit" },
    { row: "Expenses without a cost item", expense: "First aid kit" },
  ])("keeps the expenses of $row in place when selecting text", async ({ row, expense }) => {
    renderPage({
      ...overview(deposit),
      unassignedExpenses: unassignedOverview([supplies]).unassignedExpenses,
    })
    const user = userEvent.setup()
    const table = await findTable()
    const cell = table.getByRole("cell", { name: row })
    const selection = document.getSelection()!
    onTestFinished(() => selection.removeAllRanges())
    selection.selectAllChildren(cell)
    expect(selection.toString()).toBe(row)
    fireEvent.click(cell)
    expect(table.queryByText(expense)).not.toBeInTheDocument()

    selection.removeAllRanges()
    await user.click(cell)
    expect(table.getByText(expense)).toBeInTheDocument()
    selection.selectAllChildren(cell)
    fireEvent.click(cell)
    expect(table.getByText(expense)).toBeInTheDocument()
  })

  it("separates thousands while the amount is typed and sends the number", async () => {
    await i18n.changeLanguage("cs")
    const writes = renderPage(overview())
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Zapsat výdaj" }))
    const dialog = within(await screen.findByRole("dialog"))
    const field = dialog.getByLabelText("Částka (Kč) *")

    await user.type(field, "45000")
    expect(field).toHaveValue("45\u00a0000")
    await user.click(dialog.getByRole("button", { name: "Zapsat výdaj" }))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toEqual(["POST", "expenses", expect.objectContaining({ amount: 45_000 })])
  })

  it("edits and deletes an unassigned expense without offering a category", async () => {
    const updated = { ...supplies, description: "Bandages", version: "v2" }
    const writes = renderPage(unassignedOverview([supplies]), (request, state) => {
      if (request.method === "DELETE") {
        expect(new URL(request.url).searchParams.get("version")).toBe(updated.version)
        state.list = unassignedOverview()
        return new Response(null, { status: 204 })
      }
      state.list = unassignedOverview([updated])
      return json({ id: updated.id })
    })
    const user = userEvent.setup()
    const table = await findTable()
    await user.click(
      table.getByRole("button", { name: "Show expenses: Expenses without a cost item" }),
    )
    await user.click(table.getByRole("button", { name: "Edit expense: First aid kit" }))
    const edit = within(await screen.findByRole("dialog", { name: "Edit expense" }))
    expect(edit.queryByRole("combobox")).not.toBeInTheDocument()
    await user.clear(edit.getByLabelText("Description"))
    await user.type(edit.getByLabelText("Description"), "Bandages")
    await user.click(edit.getByRole("button", { name: "Save" }))

    await user.click(await table.findByRole("button", { name: "Delete expense: Bandages" }))
    const confirm = within(await screen.findByRole("dialog", { name: "Delete expense?" }))
    await user.click(confirm.getByRole("button", { name: "Delete" }))
    await waitFor(() => {
      expect(screen.queryByRole("table")).not.toBeInTheDocument()
    })
    expect(writes).toEqual([
      [
        "PUT",
        "expenses/supplies",
        {
          amount: 1_250,
          date: supplies.date,
          description: "Bandages",
          originalVersion: supplies.version,
        },
      ],
      ["DELETE", "expenses/supplies", undefined],
    ])
  })
})
