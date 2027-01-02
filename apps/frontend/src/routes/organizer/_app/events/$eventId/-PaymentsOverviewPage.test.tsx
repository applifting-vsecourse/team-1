import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { SheetData } from "write-excel-file/browser"

import { i18n } from "@/i18n"
import { spreadsheetDate } from "@/lib/spreadsheet-date"
import { PaymentsOverviewPage } from "@/routes/organizer/_app/events/$eventId/-PaymentsOverviewPage"

import { type PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const { writeXlsxFile } = vi.hoisted(() => ({
  writeXlsxFile:
    vi.fn<(sheets: { data: SheetData }[]) => { toFile: (name: string) => Promise<void> }>(),
}))
vi.mock("write-excel-file/browser", () => ({ default: writeXlsxFile }))

const entries: PaymentOverviewEntry[] = [
  {
    applicationId: "a1",
    applicationTermId: "at1",
    reminderPending: false,
    reminderDisabled: false,
    applicationNumber: 23,
    variableSymbol: "23001",
    summaryVariableSymbol: "23000",
    payableCzk: 2900,
    firstName: "Adam",
    lastName: "Dvořák",
    email: "participant@example.com",
    phone: null,
    termId: "t1",
    termName: "Summer week",
    startsOn: "2027-07-01",
    endsOn: "2027-07-07",
    paymentStatus: "PARTIALLY_PAID",
    amountDueCzk: 4900,
    amountPaidCzk: 2000,
    amountOwedCzk: 2900,
    paymentDueAt: "2026-11-01T12:00:00Z",
    overdue: true,
    reminderCount: 1,
    lastReminderAt: "2026-11-03T12:00:00Z",
    lastReminderDeliveredAt: "2026-11-03T12:00:00Z",
  },
  {
    applicationId: "a2",
    applicationTermId: "at2",
    reminderPending: true,
    reminderDisabled: false,
    variableSymbol: "41001",
    summaryVariableSymbol: "41000",
    payableCzk: 4900,
    firstName: "Jana",
    lastName: "Nováková",
    email: "participant@example.com",
    phone: null,
    termId: "t1",
    termName: "Summer week",
    startsOn: "2027-07-01",
    endsOn: "2027-07-07",
    paymentStatus: "UNPAID",
    amountDueCzk: 4900,
    amountPaidCzk: 0,
    amountOwedCzk: 4900,
    paymentDueAt: "2026-11-12T12:00:00Z",
    overdue: false,
    reminderCount: 0,
    lastReminderAt: null,
    lastReminderDeliveredAt: null,
  },
  {
    applicationId: "a3",
    applicationTermId: "at3",
    reminderPending: false,
    reminderDisabled: false,
    variableSymbol: "32001",
    summaryVariableSymbol: "32000",
    payableCzk: 0,
    firstName: "Petr",
    lastName: "Černý",
    email: "participant@example.com",
    phone: null,
    termId: "t1",
    termName: "Summer week",
    startsOn: "2027-07-01",
    endsOn: "2027-07-07",
    paymentStatus: "PAID",
    amountDueCzk: 4900,
    amountPaidCzk: 4900,
    amountOwedCzk: 0,
    paymentDueAt: "2026-11-01T12:00:00Z",
    overdue: false,
    reminderCount: 1,
    lastReminderAt: "2026-11-03T12:00:00Z",
    lastReminderDeliveredAt: "2026-11-03T12:00:00Z",
  },
]

// F7: the debt of the selection sits in the header of the table card, the row action names its person.
const overpaid: PaymentOverviewEntry = {
  ...entries[2]!,
  applicationId: "a4",
  applicationTermId: "at4",
  firstName: "Eva",
  lastName: "Malá",
  paymentStatus: "OVERPAID",
  amountPaidCzk: 5400,
  amountOwedCzk: -500,
}
const paymentApplication = (applicationId: string, owedCzk: number) => ({
  id: applicationId,
  eventId: "e1",
  eventName: "Summer camp",
  firstName: "Adam",
  lastName: "Dvořák",
  individualAccommodation: false,
  accommodationRequest: null,
  code: "C-0023",
  birthDate: "1990-05-04",
  gender: "MALE",
  pronouns: null,
  email: "participant@example.com",
  phone: null,
  isEditable: false,
  nextReminderAttemptInMs: null,
  paymentReminderDisabledAt: null,
  paymentReminderDisabledByName: null,
  bankAccount: "123456789/0000",
  amountDueCzk: 4900,
  amountPaidCzk: 4900 - owedCzk,
  amountOwedCzk: owedCzk,
  payableCzk: Math.max(0, owedCzk),
  refundableTermId: owedCzk < 0 ? "t1" : null,
  terms: [
    {
      termId: "t1",
      termNumber: 1,
      name: "Summer week",
      variableSymbol: "23001",
      status: "CONFIRMED",
      priceCzk: 4900,
      startsOn: "2027-07-01",
      endsOn: "2027-07-07",
      dueCzk: 4900,
      paidCzk: 4900 - owedCzk,
      owedCzk,
      refundableCzk: Math.max(0, -owedCzk),
      retainedCzk: 0,
      retainedOn: null,
      paymentStatus: owedCzk < 0 ? "OVERPAID" : "PARTIALLY_PAID",
      paymentDueAt: null,
      paymentReminderSentAt: null,
      paymentReminderDeliveredAt: null,
      paymentReminderSentByName: null,
    },
  ],
  payments: [],
})
const debt = () => screen.getByText("Debt in the selection").parentElement!
const rowActions = () => screen.getAllByRole("button", { name: /^Record (payment|refund) / })

const eventTerms = [
  { id: "t1", name: "Summer week", startsOn: "2027-07-01", endsOn: "2027-07-07" },
  { id: "t2", name: "Second week", startsOn: "2027-07-12", endsOn: "2027-07-18" },
]

function renderPage(
  visibleEntries = entries,
  {
    terms,
    lastStatementUploadedAt = null,
  }: { terms: typeof eventTerms | undefined; lastStatementUploadedAt?: string | null } = {
    terms: eventTerms,
  },
) {
  const overview = () =>
    new Response(
      JSON.stringify({
        totalDebtCzk: 7800,
        remindedDebtorCount: 1,
        debtByFilter: {
          ALL: { ALL: 7800, SENT: 2900, NOT_SENT: 4900 },
          UNPAID: { ALL: 4900, SENT: 0, NOT_SENT: 4900 },
          PARTIALLY_PAID: { ALL: 2900, SENT: 2900, NOT_SENT: 0 },
          PAID: { ALL: 0, SENT: 0, NOT_SENT: 0 },
          OVERDUE: { ALL: 2900, SENT: 2900, NOT_SENT: 0 },
        },
        debtorCount: 2,
        overdueCount: 1,
        lastStatementUploadedAt,
        nextReminderAttemptInMs: null,
        entries: visibleEntries,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  const fetchOverview = vi.fn(overview)
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const url = new Request(input, init).url
    if (url.endsWith("/events/e1/payments")) return Promise.resolve(fetchOverview())
    if (url.includes("/payments/preview?")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            paidCzk: 4900,
            debtCzk: 0,
            overpaymentCzk: 0,
            isOverpaymentIncrease: false,
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
      )
    }
    const applicationId = /applications\/(\w+)\/payments$/.exec(url)?.[1]
    if (!applicationId) return Promise.resolve(overview())
    const owed = applicationId === "a4" ? -500 : 2900
    return Promise.resolve(
      new Response(JSON.stringify(paymentApplication(applicationId, owed)), {
        headers: { "Content-Type": "application/json" },
      }),
    )
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => (
      <PaymentsOverviewPage
        eventId="e1"
        terms={terms}
      />
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...view, router, client, fetchOverview }
}

afterEach(async () => {
  vi.restoreAllMocks()
  writeXlsxFile.mockReset()
  sessionStorage.clear()
  await i18n.changeLanguage("en")
})

describe("PaymentsOverviewPage", () => {
  it.each([
    { locale: "en", action: "Export", headers: ["Amount due", "Received", "Debt"] },
    { locale: "cs", action: "Exportovat", headers: ["K úhradě", "Přijato", "Dluh"] },
  ])(
    "exports the original price, net receipts and current debt in $locale",
    async ({ locale, action, headers }) => {
      await i18n.changeLanguage(locale)
      const saveFile = vi.fn<(name: string) => Promise<void>>().mockResolvedValue(undefined)
      writeXlsxFile.mockReturnValue({ toFile: saveFile })
      renderPage([
        entries[0]!,
        entries[1]!,
        {
          ...entries[2]!,
          paymentStatus: "OVERPAID",
          amountPaidCzk: 5400,
          amountOwedCzk: -500,
        },
      ])
      await userEvent.click(await screen.findByRole("button", { name: action }))

      await waitFor(() => expect(saveFile).toHaveBeenCalledOnce())
      const [header, ...rows] = writeXlsxFile.mock.calls[0]![0][0]!.data
      expect(header?.slice(5, 8)).toMatchObject(headers.map((value) => ({ value })))
      expect(rows.map((row) => [row[0], ...row.slice(5, 8)])).toEqual(
        expect.arrayContaining([
          ["Adam Dvořák", 4900, 2000, 2900],
          ["Jana Nováková", 4900, 0, 4900],
          ["Petr Černý", 4900, 5400, 0],
        ]),
      )
      // The first entry whole: the other columns don't depend on the amounts above.
      expect(rows.find((row) => row[0] === "Adam Dvořák")).toEqual([
        "Adam Dvořák",
        23,
        "23001",
        expect.stringContaining("Summer week"),
        expect.stringContaining(" · "),
        4900,
        2000,
        2900,
        spreadsheetDate("2026-11-01T12:00:00Z"),
        1,
        spreadsheetDate("2026-11-03T12:00:00Z"),
        "participant@example.com",
        null,
      ])
    },
  )

  it.each([
    ["en", "Last statement: 30 Dec 2026"],
    ["cs", "Poslední výpis: 30. 12. 2026"],
  ])("shows the day of the last bank statement upload in %s", async (locale, text) => {
    await i18n.changeLanguage(locale)
    renderPage(entries, { terms: eventTerms, lastStatementUploadedAt: "2026-12-30T12:00:00Z" })
    expect(await screen.findByText(text)).toBeVisible()
  })

  it("shows no statement date until a statement has been uploaded", async () => {
    renderPage()
    await screen.findByText("Debt across the event")
    expect(screen.queryByText(/Last statement/)).not.toBeInTheDocument()
  })

  it("selects only terms that wait for a reminder and sends it after confirming", async () => {
    renderPage()
    await screen.findByText("Debt across the event")
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Select for reminder" }))
    expect(
      screen.getByRole("checkbox", { name: "Select Adam Dvořák for a payment reminder" }),
    ).toBeDisabled()
    expect(screen.queryByText(/Selected: \d/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Adam Dvořák" })).not.toBeInTheDocument()
    expect(screen.getByText("Adam Dvořák")).toBeVisible()

    await userEvent.click(
      screen.getByRole("checkbox", { name: "Select Jana Nováková for a payment reminder" }),
    )
    expect(screen.getByText(/Selected: 1 · debt/)).toBeVisible()

    const sent: { url: string; method: string; body: string }[] = []
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const request = input as Request
      sent.push({ url: request.url, method: request.method, body: await request.clone().text() })
      const row = {
        applicationId: "a2",
        applicationTermId: "at2",
        firstName: "Jana",
        lastName: "Nováková",
        termNumber: 1,
        termName: "Summer week",
        startsOn: "2027-07-01",
        endsOn: "2027-07-07",
        owedCzk: 4900,
      }
      return new Response(JSON.stringify({ rows: [row] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    })
    await userEvent.click(screen.getByRole("button", { name: "Send payment reminder" }))
    const dialog = await screen.findByRole("dialog", { name: "Send payment reminder?" })
    expect(within(dialog).getByText("Jana Nováková")).toBeVisible()
    await userEvent.click(within(dialog).getByRole("button", { name: "Send reminder" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    const post = sent.find((request) => request.url.includes("payment-reminders"))
    expect(post?.method).toBe("POST")
    expect(JSON.parse(post!.body)).toEqual({ applicationTermIds: ["at2"] })
  })

  it("explains a sent reminder on its checkbox and lets the organizer repeat it", async () => {
    renderPage([{ ...entries[0]!, reminderPending: true }, entries[1]!])
    await screen.findByText("Debt across the event")
    await userEvent.click(screen.getByRole("button", { name: "Select for reminder" }))
    const box = screen.getByRole("checkbox", { name: "Select Adam Dvořák for a payment reminder" })
    expect(box).toBeEnabled()
    await userEvent.hover(box)
    expect(
      (await screen.findAllByText("A reminder was already sent 3 Nov 2026. It can be sent again."))
        .length,
    ).toBeGreaterThan(0)
    await userEvent.click(box)
    await userEvent.click(screen.getByRole("button", { name: "Send payment reminder" }))
    expect(
      within(await screen.findByRole("dialog")).getByText("Getting the reminder again: 1"),
    ).toBeVisible()
  })

  it.each([
    ["en", "Payment reminder", "Sent 3 Nov 2026", "Waiting to be sent", "Switched off"],
    ["cs", "Výzva k zaplacení", "Odeslána 3. 11. 2026", "Čeká na odeslání", "Vypnuta"],
  ])(
    "labels sent, queued and disabled reminders in %s",
    async (locale, label, sent, queued, disabled) => {
      await i18n.changeLanguage(locale)
      renderPage([
        entries[0]!,
        { ...entries[1]!, reminderDisabled: true },
        { ...entries[2]!, lastReminderDeliveredAt: null },
      ])
      expect(await screen.findByText(`${label}: ${sent}`)).toBeVisible()
      expect(screen.getByText(`${label}: ${disabled}`)).toBeVisible()
      expect(screen.getByText(`${label}: ${queued}`)).toBeVisible()
    },
  )

  it("shows the unfiltered debt total and opens the existing payment history", async () => {
    renderPage()
    expect((await screen.findByText("Debt across the event")).parentElement).toHaveTextContent(
      /7,800/,
    )
    expect(screen.getByText("2 participants with debt · all terms")).toBeVisible()
    expect(rowActions()).toHaveLength(2)
    for (const action of rowActions()) expect(action).toHaveAttribute("data-size", "sm")
    expect(screen.getByText("#23")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Adam Dvořák" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/applications/a1?from=payments#payments",
    )
  })

  it("stretches the name link over the row and keeps the action above it", async () => {
    renderPage()
    const row = (await screen.findByText("Adam Dvořák")).closest("li")!
    const link = within(row).getByRole("link", { name: "Adam Dvořák" })
    // The link's ::after covers the row, so middle and Ctrl+click on the row open the detail too.
    expect(link).toHaveClass("after:absolute", "after:inset-0")
    const action = within(row).getByRole("button", { name: "Record payment Adam Dvořák" })
    expect(link).not.toContainElement(action)
    expect(action).toHaveClass("relative", "z-10")
    await userEvent.click(action)
    expect(await screen.findByRole("dialog")).toBeVisible()
  })

  it("returns focus to the row's action when the dialog closes", async () => {
    renderPage()
    const action = await screen.findByRole("button", { name: "Record payment Adam Dvořák" })
    action.focus()
    await userEvent.keyboard("{Enter}")
    await screen.findByRole("dialog", { name: "Record payment: Adam Dvořák" })
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(action).toHaveFocus())

    await userEvent.keyboard("{Enter}")
    const dialog = await screen.findByRole("dialog", { name: "Record payment: Adam Dvořák" })
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(action).toHaveFocus())
  })

  it("keeps the draft payment when the overview fails to refresh in the background", async () => {
    const { client, fetchOverview } = renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Record payment Adam Dvořák" }))
    await user.click(await screen.findByRole("radio", { name: "Record another amount" }))
    const amount = screen.getByRole("textbox", { name: "Amount *" })
    await user.type(amount, "123")

    const queryKey = overviewKeys.paymentsOf("e1")
    fetchOverview.mockReturnValueOnce(new Response(null, { status: 503 }))
    await act(() => client.refetchQueries({ queryKey }))
    expect(client.getQueryState(queryKey)?.status).toBe("error")
    await user.type(amount, "4")
    expect(screen.getByRole("textbox", { name: "Amount *" })).toHaveValue("1234")
  })

  it("discards previously loaded payments when access is refused", async () => {
    const { client, fetchOverview } = renderPage()
    await screen.findByText("Adam Dvořák")

    fetchOverview.mockReturnValueOnce(Response.json({ code: "FORBIDDEN" }, { status: 403 }))
    const queryKey = overviewKeys.paymentsOf("e1")
    await act(() => client.refetchQueries({ queryKey }))

    expect(await screen.findByText("Payments could not be loaded")).toBeVisible()
    expect(client.getQueryData(queryKey)).toBeUndefined()
    expect(screen.queryByText("Adam Dvořák")).not.toBeInTheDocument()
  })

  it("records a payment on the whole application from a row with a debt", async () => {
    renderPage()
    await userEvent.click(await screen.findByRole("button", { name: "Record payment Adam Dvořák" }))
    // Loading keeps the plain title; the loaded dialog names the person and has no type switch.
    const dialog = await screen.findByRole("dialog", { name: "Record payment: Adam Dvořák" })
    expect(await within(dialog).findByRole("combobox", { name: "Term" })).toHaveTextContent(
      "Whole application",
    )
    expect(within(dialog).queryByRole("radio", { name: "Refund" })).not.toBeInTheDocument()
    expect(within(dialog).getByText(/^Debt: CZK\s2,900$/)).toBeVisible()
    expect(await within(dialog).findByText(/^After saving, debt CZK\s0$/)).toBeVisible()
  })

  it("records a refund of the row's term from an overpaid row", async () => {
    renderPage([overpaid])
    await userEvent.click(await screen.findByRole("button", { name: "Record refund Eva Malá" }))
    const dialog = await screen.findByRole("dialog", { name: "Record refund: Adam Dvořák" })
    expect(await within(dialog).findByRole("textbox", { name: "Amount *" })).toHaveValue("500")
    expect(within(dialog).getByRole("combobox")).toHaveTextContent("Summer week")
  })

  it("keeps the filters and search when the list is opened again", async () => {
    const first = renderPage()
    await userEvent.type(await screen.findByRole("searchbox"), "Adam")
    first.unmount()

    renderPage()
    expect(await screen.findByRole("searchbox")).toHaveValue("Adam")
    expect(screen.queryByText("Jana Nováková")).not.toBeInTheDocument()
  })

  it("keeps the page when the list is opened again", async () => {
    const many = Array.from({ length: 25 }, (_, index) => ({
      ...entries[0]!,
      applicationId: `a${index}`,
      applicationTermId: `at${index}`,
      lastName: `Number ${index}`,
    }))
    const first = renderPage(many)
    await userEvent.click(await screen.findByRole("button", { name: "Next page" }))
    expect(screen.getByRole("link", { name: "Adam Number 20" })).toBeVisible()
    first.unmount()

    renderPage(many)
    expect(await screen.findByRole("link", { name: "Adam Number 20" })).toBeVisible()
  })

  it("returns to all terms and the first page when the remembered term is gone", async () => {
    const key = "togena:list-view:e1:payments"
    sessionStorage.setItem(key, JSON.stringify({ termId: "deleted", page: 1 }))
    const many = Array.from({ length: 25 }, (_, index) => ({
      ...entries[0]!,
      applicationId: `a${index}`,
      applicationTermId: `at${index}`,
      lastName: `Number ${index}`,
    }))
    renderPage(many)

    expect(await screen.findByRole("link", { name: "Adam Number 0" })).toBeVisible()
    expect(JSON.parse(sessionStorage.getItem(key)!)).toMatchObject({ termId: "ALL", page: 0 })
  })

  it("keeps the remembered term while the terms are still loading", async () => {
    const key = "togena:list-view:e1:payments"
    sessionStorage.setItem(key, JSON.stringify({ termId: "t2" }))
    renderPage(entries, { terms: undefined })

    await screen.findByRole("searchbox")
    expect(JSON.parse(sessionStorage.getItem(key)!)).toMatchObject({ termId: "t2" })
  })

  it("lists the payments with the due date and reminders of each row", async () => {
    renderPage()
    const row = (await screen.findByText("Adam Dvořák")).closest("li")!
    expect(row).toHaveTextContent(/Summer week · .*2027 · VS 23001/)
    expect(row).toHaveTextContent(/Due 1 Nov 2026/)
    expect(row).toHaveTextContent("Partly paid")
    expect(row).toHaveTextContent(/2,900/)
    // Critical states are full fills, like Přihlášky: partly paid amber, past due red, on desktop too.
    expect(within(row).getByText("Partly paid")).toHaveClass("bg-status-attention")
    expect(within(row).getByText("Past due")).toHaveClass("bg-status-critical")
    expect(row).toHaveTextContent("Payment reminder: Sent 3 Nov 2026")
    // A settled row keeps its due date but has no amount and no action.
    const settled = screen.getByText("Petr Černý").closest("li")!
    expect(settled).toHaveTextContent(/Due 1 Nov 2026/)
    expect(settled).not.toHaveTextContent(/Debt|Overpayment/)
    expect(within(settled).queryByRole("button")).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Cancellation terms" })).toBeVisible()
  })

  it("filters outstanding balances across payment states and keeps the reminder filter", async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole("combobox", { name: "Payment status" }))
    await user.click(await screen.findByRole("option", { name: "With debt" }))
    expect(screen.getByText("Adam Dvořák")).toBeVisible()
    expect(screen.getByText("Jana Nováková")).toBeVisible()
    expect(screen.queryByText("Petr Černý")).not.toBeInTheDocument()
    expect(debt()).toHaveTextContent(/7,800/)
    await user.click(screen.getByRole("combobox", { name: "Payment reminders" }))
    await user.click(await screen.findByRole("option", { name: "Sent, still unpaid" }))
    expect(screen.queryByText("Jana Nováková")).not.toBeInTheDocument()
    expect(debt()).toHaveTextContent(/2,900/)
  })

  // F6: from lg the filters sit in the toolbar with their name as a prefix; below lg they are in a
  // bottom sheet behind an icon button next to the search, and „Cancellation terms“ is in the „⋯“ menu.
  it("puts the phone filters in a sheet and the secondary action in the „⋯“ menu", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText("Adam Dvořák")
    expect(screen.getByRole("link", { name: "Cancellation terms" }).parentElement).toHaveClass(
      "max-lg:hidden",
    )
    await user.click(screen.getByRole("button", { name: "More actions" }))
    expect(await screen.findByRole("menuitem", { name: "Cancellation terms" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/payments/cancellation",
    )
    await user.keyboard("{Escape}")

    const trigger = screen.getByRole("button", { name: "Filters" })
    expect(trigger).toHaveClass("lg:hidden")
    expect(trigger.parentElement).toContainElement(screen.getByRole("searchbox"))
    await user.click(trigger)
    const sheet = within(screen.getByRole("dialog", { name: "Filters" }))
    await user.click(sheet.getByRole("combobox", { name: "Payment status" }))
    await user.click(await screen.findByRole("option", { name: "With debt" }))
    expect(screen.queryByText("Petr Černý")).not.toBeInTheDocument()
    await user.click(sheet.getByRole("button", { name: "Close filters" }))
    expect(await screen.findByRole("button", { name: "Filters (1)" })).toBeInTheDocument()
    // The applied filter is a removable chip under the search.
    const chips = screen.getByRole("group", { name: "Active filters" })
    expect(chips).toHaveClass("lg:hidden")
    await user.click(within(chips).getByRole("button", { name: "Remove filter: With debt" }))
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
    expect(screen.queryByRole("group", { name: "Active filters" })).not.toBeInTheDocument()
    expect(screen.getByText("Petr Černý")).toBeInTheDocument()
  })

  it("shows only still-indebted participants when filtering sent reminders", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText("Adam Dvořák")
    await user.click(screen.getByRole("combobox", { name: "Payment reminders" }))
    await user.click(await screen.findByRole("option", { name: "Sent, still unpaid" }))
    expect(screen.getByText("Adam Dvořák")).toBeVisible()
    expect(screen.queryByText("Jana Nováková")).not.toBeInTheDocument()
    expect(screen.queryByText("Petr Černý")).not.toBeInTheDocument()
    expect(debt()).toHaveTextContent(/2,900/)
  })

  it("intersects the search, term, status and reminder across the whole selection", async () => {
    const user = userEvent.setup()
    renderPage([
      ...entries,
      {
        ...entries[0]!,
        termId: "t2",
        termName: "Second week",
        variableSymbol: "23002",
        amountPaidCzk: 4200,
        amountOwedCzk: 700,
        payableCzk: 700,
      },
    ])
    const search = await screen.findByRole("searchbox")
    await user.type(search, "dvorak Adam")
    expect(debt()).toHaveTextContent(/3,600/)
    await user.clear(search)
    await user.type(search, "23002")
    expect(debt()).toHaveTextContent(/700/)
    await user.clear(search)
    await user.type(search, "23000")
    expect(debt()).toHaveTextContent(/3,600/)
    await user.click(screen.getByRole("combobox", { name: "Term" }))
    await user.click(await screen.findByRole("option", { name: "Second week" }))
    await user.click(screen.getByRole("combobox", { name: "Payment status" }))
    await user.click(await screen.findByRole("option", { name: "With debt" }))
    await user.click(screen.getByRole("combobox", { name: "Payment reminders" }))
    await user.click(await screen.findByRole("option", { name: "Sent, still unpaid" }))
    expect(debt()).toHaveTextContent(/700/)
    expect(rowActions()).toHaveLength(1)
    await user.clear(search)
    await user.type(search, "Jana")
    expect(debt()).toHaveTextContent(/CZK 0/)
    await user.click(screen.getByRole("button", { name: /Clear filters/ }))
    expect(search).toHaveValue("")
    expect(rowActions()).toHaveLength(3)
  })

  it("prefers a complete symbol over another application with the same suffix", async () => {
    renderPage([
      { ...entries[0]!, variableSymbol: "14002", summaryVariableSymbol: "14000" },
      { ...entries[1]!, variableSymbol: "114002", summaryVariableSymbol: "114000" },
    ])
    const user = userEvent.setup()
    const search = await screen.findByRole("searchbox")
    for (const symbol of ["14002", "14000"]) {
      await user.clear(search)
      await user.type(search, symbol)
      expect(debt()).toHaveTextContent(/2,900/)
      expect(screen.queryByText("Jana Nováková")).toBeNull()
    }
    await user.clear(search)
    await user.type(search, "400")
    expect(debt()).toHaveTextContent(/7,800/)
  })

  it("labels a negative balance as an overpayment", async () => {
    renderPage([
      ...entries,
      {
        ...entries[2]!,
        applicationId: "a4",
        applicationTermId: "at4",
        reminderPending: false,
        reminderDisabled: false,
        firstName: "Eva",
        lastName: "Malá",
        amountPaidCzk: 5400,
        amountOwedCzk: -500,
        paymentStatus: "OVERPAID",
      },
    ])
    expect(await screen.findByText("Eva Malá")).toBeVisible()
    // The amount is behind the triangle next to "Paid", not a text of its own.
    expect(screen.getByRole("button", { name: /^Overpayment: CZK\s500$/ })).toBeVisible()
    expect(screen.queryByText(/^Overpayment:/)).not.toBeInTheDocument()
  })

  it("uses the overdue and reminder tiles as shortcuts to the filters", async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole("button", { name: "Show in table: Past due" }))
    expect(screen.getByRole("combobox", { name: "Payment status" })).toHaveTextContent("Past due")
    expect(screen.getByRole("heading", { level: 2, name: "1 application in a term" })).toBeVisible()
    expect(debt()).toHaveTextContent("Debt in the selectionCZK 2,900")
    await user.click(screen.getByRole("button", { name: "Show in table: After a sent reminder" }))
    // A filter set to everything shows just „All“ next to its prefix (F6).
    expect(screen.getByRole("combobox", { name: "Payment status" })).toHaveTextContent(
      /^Payment statusAll$/,
    )
    expect(screen.getByRole("combobox", { name: "Payment reminders" })).toHaveTextContent(
      "Sent, still unpaid",
    )
    await user.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull()
  })

  it("identifies an unnamed term by its dates", async () => {
    renderPage([{ ...entries[0]!, termName: null }])
    expect(await screen.findByText("Adam Dvořák")).toBeVisible()
    expect(screen.getByText("1–7 Jul 2027 · VS 23001")).toBeVisible()
  })
})
