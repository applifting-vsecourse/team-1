import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { BankStatementImportPage } from "./-BankStatementImportPage"

const unmatched = {
  transactions: [
    {
      id: "b1",
      bookedOn: "2026-05-05",
      amountCents: 144350,
      currency: "CZK",
      variableSymbol: null,
      counterpartyName: "Hana Novotná",
      message: "Camp",
      reason: "NO_VARIABLE_SYMBOL",
      applicationId: null,
      applicantName: null,
    },
    {
      id: "b2",
      bookedOn: "2026-05-06",
      amountCents: 10000,
      currency: "EUR",
      variableSymbol: "12002",
      counterpartyName: null,
      message: null,
      reason: "UNSUPPORTED_CURRENCY",
      applicationId: "a1",
      applicantName: "Jana Nováková",
    },
  ],
}
const importResult = {
  matchedCount: 2,
  matchedCzk: 7000,
  unmatchedTransactions: [],
  unmatchedCount: 2,
  unmatchedCzk: 300,
  overpaidCount: 1,
  overpaidCzk: 100,
  duplicateCount: 3,
  ignoredCount: 1,
  annotatedCsv: "ID operace;Datum;Objem;VS;Výsledek párování\r\n1;05.05.2026;100;12001;Spárováno",
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

function renderPage(...responses: Response[]) {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const request = new Request(input, init)
    return Promise.resolve(
      request.method === "POST" ? (responses.shift() ?? json(importResult)) : json(unmatched),
    )
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <BankStatementImportPage eventId="e1" />,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return fetchMock
}

const csv = new File(["ID operace;Datum;Objem;VS"], "vypis.csv", { type: "text/csv" })

const preview = {
  needsMapping: true,
  headers: ["Credit", "Booking", "Reference", "Note", "Id", "Name"],
  rows: [
    ["200", "2026-03-05", "0007", "Camp", "123", "Alice"],
    ["100", "2026-03-06", "8", "", "124", "Bob"],
  ],
}
async function choose(name: string | RegExp, column: string) {
  await userEvent.click(screen.getByRole("combobox", { name }))
  await userEvent.click(await screen.findByRole("option", { name: new RegExp("^" + column) }))
}

afterEach(() => vi.restoreAllMocks())

describe("BankStatementImportPage", () => {
  it("explains matching once and marks only the three required columns", async () => {
    renderPage(json(preview))
    expect(await screen.findByText("Payments are matched by variable symbol.")).toBeVisible()
    expect(screen.getByText("CSV, up to 2 MB")).toBeVisible()
    expect(screen.queryByText(/The file stays unchanged/)).toBeNull()

    await userEvent.upload(screen.getByTestId("upload-input"), csv)
    await screen.findByText("Map statement columns")
    for (const label of ["Date", "Amount", "Variable symbol"]) {
      expect(screen.getByLabelText(label + " *")).toBeRequired()
    }
    for (const label of ["Payer", "Message", "Payment ID"]) {
      expect(screen.getByLabelText(label)).not.toBeRequired()
    }
  })

  it("lists the unmatched payments with the reason; only a payment in whole crowns can be assigned", async () => {
    renderPage()
    const row = (await screen.findByText("Hana Novotná")).closest("tr")!
    expect(row).toHaveTextContent("No variable symbol")
    expect(screen.getByText("The currency is not CZK")).toBeVisible()
    expect(screen.getByText(/€100\.00/)).toBeVisible()
    expect(screen.getByText(/1,443\.50/)).toBeVisible()
    // Cents (1,443.50) and EUR: no button, and no extra "cannot assign" text next to the reason.
    expect(screen.queryByRole("button", { name: /^Assign/ })).toBeNull()
    expect(screen.queryByText(/Cannot assign/i)).toBeNull()
    expect(screen.getByRole("link", { name: "Jana Nováková" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/applications/a1?from=import#payments",
    )
  })

  it("shows an accessible mobile label and a dash when the payer and message are missing", async () => {
    renderPage()
    const row = (await screen.findByText("The currency is not CZK")).closest("tr")!
    const label = within(row).getByText("Payer and message")
    const cell = label.closest("td")!
    expect(label).not.toHaveAttribute("aria-hidden")
    expect(within(cell).getByText("–")).toHaveClass("md:hidden")
    // The name from the application is not the payer: it sits in its own labelled column.
    const link = within(row).getByRole("link", { name: "Jana Nováková" })
    expect(link.closest("td")).not.toBe(cell)
    expect(within(link.closest("td")!).getByText("Application")).toHaveClass("md:hidden")
  })

  it("shows the summary after the upload: matched, unmatched, overpayments, skipped duplicates", async () => {
    const fetchMock = renderPage()
    await screen.findByText("Hana Novotná")
    await userEvent.upload(screen.getByTestId("upload-input"), csv)
    expect(await screen.findByText("Matched")).toBeVisible()
    expect(screen.getByText("Unmatched")).toBeVisible()
    expect(screen.getByText("Overpayments")).toBeVisible()
    expect(screen.getByText(/7,000/)).toBeVisible()
    expect(screen.getByText(/3 transactions were already imported/)).toBeVisible()
    expect(screen.getByText(/1 outgoing transaction was skipped/)).toBeVisible()
    const post = fetchMock.mock.calls
      .map(([input]) => input)
      .find((input): input is Request => input instanceof Request && input.method === "POST")
    expect(post?.url).toContain("/organizer/events/e1/bank-statements")
    expect(post?.headers.get("Content-Type")).toBe("text/csv")
  })

  it("offers the uploaded CSV with the result column as a download, named after the upload", async () => {
    renderPage()
    await screen.findByText("Hana Novotná")
    expect(screen.queryByRole("button", { name: /Download a copy/ })).toBeNull()
    await userEvent.upload(screen.getByTestId("upload-input"), csv)
    const download = await screen.findByRole("button", { name: "Download a copy with the result" })

    let blob: Blob | undefined
    // jsdom has no object URLs; the Blob is what would be saved.
    Object.assign(URL, {
      createObjectURL: (value: Blob) => {
        blob = value
        return "blob:statement"
      },
      revokeObjectURL: vi.fn(),
    })
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe("vypis-result.csv")
    })
    await userEvent.click(download)
    expect(click).toHaveBeenCalledTimes(1)
    // UTF-8 BOM first so Excel reads the diacritics, then the CSV exactly as the server sent it.
    const bytes = await new Promise<Uint8Array>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
      reader.readAsArrayBuffer(blob!)
    })
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes)).toBe(
      `\uFEFF${importResult.annotatedCsv}`,
    )
    Reflect.deleteProperty(URL, "createObjectURL")
    Reflect.deleteProperty(URL, "revokeObjectURL")
  })

  it.each([
    ["saved", "Columns matched using the saved mapping"],
    ["fio", "Fio bank statement"],
  ])("skips mapping for %s and shows the file and source", async (source, label) => {
    renderPage(json({ ...importResult, source }))
    await userEvent.upload(await screen.findByTestId("upload-input"), csv)
    expect(await screen.findByText(new RegExp(label))).toBeVisible()
    expect(screen.getByText(/vypis.csv/)).toBeVisible()
    expect(screen.queryByRole("combobox")).toBeNull()
  })

  it("validates the preview and sends the same CSV with zero-based columns only after confirmation", async () => {
    const fetchMock = renderPage(json(preview))
    await userEvent.upload(await screen.findByTestId("upload-input"), csv)
    const process = await screen.findByRole("button", { name: "Process statement" })
    expect(screen.queryByText("Matched")).toBeNull()
    await choose("Date", "Booking")
    expect(screen.getByText(/2026-03-05.*2026-03-06/)).toBeVisible()
    await choose("Amount", "Credit")
    await userEvent.click(process)
    expect(screen.getByRole("alert")).toHaveTextContent("Missing required column: Variable symbol")
    expect(screen.getByText("Choose the variable symbol column.")).toBeVisible()
    const posts = () =>
      fetchMock.mock.calls
        .map(([input]) => input)
        .filter((input): input is Request => input instanceof Request && input.method === "POST")
    expect(posts()).toHaveLength(1)
    await choose("Variable symbol", "Reference")
    await choose(/Payer/, "Name")
    await choose(/Message/, "Note")
    await choose(/Payment ID/, "Id")
    expect(screen.queryByRole("alert")).toBeNull()
    await userEvent.click(process)
    expect(await screen.findByText("Matched")).toBeVisible()
    expect(posts()).toHaveLength(2)
    expect(new URL(posts()[0]!.url).search).toBe("")
    expect(JSON.parse(new URL(posts()[1]!.url).searchParams.get("columns")!)).toEqual({
      date: 1,
      amount: 0,
      variableSymbol: 2,
      payer: 5,
      message: 3,
      paymentId: 4,
    })
  })

  it("preserves the choices after a rejected mapping and allows cancellation", async () => {
    renderPage(
      json(preview),
      json({ statusCode: 400, code: "BANK_STATEMENT_INVALID", message: "Invalid" }, 400),
    )
    await userEvent.upload(await screen.findByTestId("upload-input"), csv)
    await screen.findByText("Map statement columns")
    await choose("Date", "Booking")
    await choose("Amount", "Credit")
    await choose("Variable symbol", "Reference")
    await userEvent.click(screen.getByRole("button", { name: "Process statement" }))
    expect(await screen.findByRole("alert")).toHaveTextContent(/not a supported bank statement/)
    expect(screen.getByRole("combobox", { name: "Date" })).toHaveTextContent("Booking")
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(screen.getByTestId("upload-input")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("shows the translated error when the file is not a statement", async () => {
    renderPage(json({ statusCode: 400, code: "BANK_STATEMENT_INVALID", message: "Invalid" }, 400))
    await screen.findByText("Hana Novotná")
    await userEvent.upload(screen.getByTestId("upload-input"), csv)
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/not a supported bank statement/),
    )
  })
})
