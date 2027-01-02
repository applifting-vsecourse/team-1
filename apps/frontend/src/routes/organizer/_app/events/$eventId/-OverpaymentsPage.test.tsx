import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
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

import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { OverpaymentsPage } from "@/routes/organizer/_app/events/$eventId/-OverpaymentsPage"

import type { Overpayment } from "@/features/event-overview/api/overpayments"
import type { PaymentApplication } from "@/features/event-overview/api/payments"

const first: Overpayment = {
  applicationId: "a1",
  applicationNumber: 23,
  firstName: "Adam",
  lastName: "Dvořák",
  termId: "t1",
  termName: "Summer week",
  startsOn: "2027-07-01",
  endsOn: "2027-07-07",
  status: "CANCELLED",
  variableSymbol: "23001",
  summaryVariableSymbol: "23000",
  amountCzk: 700,
}
const second: Overpayment = {
  ...first,
  termId: "t2",
  termName: "Second week",
  variableSymbol: "23002",
  amountCzk: 1000,
  status: "CONFIRMED",
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
  })
}

function setup(
  rows: Overpayment[],
  fetchResponse: typeof fetch = () => Promise.resolve(jsonResponse(rows)),
) {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(fetchResponse)
  const root = createRootRoute()
  const route = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => (
      <OverpaymentsPage
        eventId="e1"
        terms={[]}
      />
    ),
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory(),
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { fetchMock, client }
}

const paymentApplication = (refundableCzk: number): PaymentApplication => ({
  id: first.applicationId,
  eventId: "e1",
  eventName: "Summer camp",
  firstName: first.firstName,
  lastName: first.lastName,
  individualAccommodation: false,
  accommodationRequest: null,
  code: "C-0023",
  birthDate: "1990-05-04",
  gender: "MALE",
  pronouns: null,
  email: "adam@example.com",
  phone: null,
  isEditable: false,
  nextReminderAttemptInMs: null,
  paymentReminderDisabledAt: null,
  paymentReminderDisabledByName: null,
  bankAccount: "123456789/0000",
  amountDueCzk: 0,
  amountPaidCzk: refundableCzk,
  amountOwedCzk: -refundableCzk,
  payableCzk: 0,
  refundableTermId: refundableCzk > 0 ? first.termId : null,
  terms: [
    {
      termId: first.termId,
      termNumber: 1,
      name: first.termName,
      variableSymbol: first.variableSymbol,
      status: first.status,
      priceCzk: 4900,
      startsOn: first.startsOn,
      endsOn: first.endsOn,
      dueCzk: 0,
      paidCzk: refundableCzk,
      owedCzk: -refundableCzk,
      refundableCzk,
      retainedCzk: 0,
      retainedOn: null,
      paymentStatus: refundableCzk > 0 ? "OVERPAID" : "NOTHING_DUE",
      paymentDueAt: null,
      paymentReminderSentAt: null,
      paymentReminderDeliveredAt: null,
      paymentReminderSentByName: null,
    },
  ],
  payments: [],
})

afterEach(() => {
  focusManager.setFocused(undefined)
  vi.restoreAllMocks()
  sessionStorage.clear()
})

describe("OverpaymentsPage", () => {
  it("links to the application and filters term settlements by their own payment reference", async () => {
    setup([
      first,
      second,
      {
        ...first,
        applicationId: "a2",
        applicationNumber: 123,
        termId: "t3",
        variableSymbol: "123001",
        summaryVariableSymbol: "123000",
      },
    ])
    const table = await screen.findByRole("table")
    const search = screen.getByRole("searchbox")
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument()
    await userEvent.type(search, " ")
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument()
    await userEvent.clear(search)
    const row = within(table).getByRole("row", { name: /\b23001\b/ })
    expect(within(row).getByText("Cancelled")).toBeInTheDocument()
    expect(within(row).getByRole("link", { name: "Adam Dvořák" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/applications/a1?from=overpayments#payments",
    )
    await userEvent.type(search, "23001")
    expect(within(table).queryByRole("row", { name: /123001/ })).not.toBeInTheDocument()
    await userEvent.clear(search)
    await userEvent.type(search, "dvorak 23002")
    expect(within(table).queryByRole("row", { name: /\b23001\b/ })).not.toBeInTheDocument()
    expect(within(table).getByRole("row", { name: /23002/ })).toBeInTheDocument()
    expect(screen.queryByText(/outstanding in selection/)).not.toBeInTheDocument()
    await userEvent.clear(search)
    await userEvent.type(search, "dvorak 23000")
    expect(within(table).getByRole("row", { name: /\b23001\b/ })).toBeInTheDocument()
    expect(within(table).getByRole("row", { name: /\b23002\b/ })).toBeInTheDocument()
    expect(within(table).queryByRole("row", { name: /123001/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(within(table).getByRole("row", { name: /\b23001\b/ })).toBeInTheDocument()
  })

  it("pages results inside the table panel and resets to page one when the term filter changes", async () => {
    const user = userEvent.setup()
    setup(
      Array.from({ length: 21 }, (_, index) => ({
        ...first,
        applicationId: `a${index}`,
        applicationNumber: 23 + index,
        variableSymbol: String((23 + index) * 1000 + 1),
      })),
    )
    const table = await screen.findByRole("table")
    const pagination = screen.getByRole("navigation", { name: "Pagination" })
    expect(table.parentElement?.parentElement).toContainElement(pagination)
    expect(screen.queryByRole("combobox", { name: "Results per page" })).not.toBeInTheDocument()
    await user.click(within(pagination).getByRole("button", { name: "Next page" }))
    expect(within(table).getByRole("row", { name: /43001/ })).toBeVisible()
    expect(within(table).queryByRole("row", { name: /23001/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole("combobox", { name: "Term" }))
    await user.click(screen.getByRole("option", { name: /Summer week/ }))
    expect(within(table).getByRole("row", { name: /23001/ })).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument()
  })

  it("returns to all terms when the remembered term is gone", async () => {
    const key = "togena:list-view:e1:overpayments"
    sessionStorage.setItem(key, JSON.stringify({ termId: "deleted", page: 1 }))
    setup([first, second])

    const table = await screen.findByRole("table")
    expect(within(table).getByRole("row", { name: /23001/ })).toBeVisible()
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument()
    expect(JSON.parse(sessionStorage.getItem(key)!)).toMatchObject({ termId: "all", page: 0 })
  })

  it("applies and clears the term directly from the toolbar", async () => {
    const user = userEvent.setup()
    setup([first, second])
    const table = await screen.findByRole("table")
    await user.click(screen.getByRole("combobox", { name: "Term" }))
    await user.click(screen.getByRole("option", { name: /Second week/ }))
    expect(within(table).queryByRole("row", { name: /23001/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(within(table).getByRole("row", { name: /23001/ })).toBeVisible()
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument()
  })

  it("keeps the typed refund during and after a background refresh on return", async () => {
    const refresh = Promise.withResolvers<void>()
    const initialResponses = new Map<string, unknown>([
      ["/organizer/events/e1/payments/overpayments", [first]],
      ["/organizer/applications/a1/payments", paymentApplication(first.amountCzk)],
    ])
    const refreshedResponses = new Map<string, unknown>([
      ["/organizer/events/e1/payments/overpayments", [{ ...first, amountCzk: 600 }]],
      ["/organizer/applications/a1/payments", paymentApplication(600)],
    ])
    const requested = new Set<string>()
    const { fetchMock } = setup([first], async (input) => {
      const pathname = new URL(new Request(input).url).pathname
      const endpoint = pathname.replace(/^\/api/, "")
      if (!initialResponses.has(endpoint)) throw new Error(`Unexpected request: ${pathname}`)
      if (requested.has(endpoint)) {
        await refresh.promise
        return jsonResponse(refreshedResponses.get(endpoint))
      }
      requested.add(endpoint)
      return jsonResponse(initialResponses.get(endpoint))
    })

    const table = await screen.findByRole("table")
    await userEvent.click(within(table).getByRole("button", { name: "Record refund" }))
    const dialog = await screen.findByRole("dialog")
    const amount = await within(dialog).findByRole("textbox", { name: "Amount *" })
    expect(amount).toHaveValue("700")
    await userEvent.clear(amount)
    await userEvent.type(amount, "350")

    act(() => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4))
    expect(
      within(screen.getByRole("dialog")).getByRole("textbox", { name: "Amount *" }),
    ).toHaveValue("350")

    refresh.resolve()
    expect(await within(dialog).findByText(/you can refund at most CZK 600/)).toBeInTheDocument()
    expect(within(dialog).getByRole("textbox", { name: "Amount *" })).toHaveValue("350")
  })

  it("loads fresh payment data before the refund dialog shows a prefilled amount", async () => {
    const fresh = Promise.withResolvers<void>()
    const { client } = setup([first], async (input) => {
      if (new Request(input).url.endsWith("/overpayments")) return jsonResponse([first])
      await fresh.promise
      return jsonResponse(paymentApplication(450))
    })
    client.setQueryData(["eventOverview", "payments", "a1"], paymentApplication(700))

    const table = await screen.findByRole("table")
    await userEvent.click(within(table).getByRole("button", { name: "Record refund" }))
    expect(within(screen.getByRole("dialog")).queryByRole("textbox")).not.toBeInTheDocument()
    fresh.resolve()
    expect(await screen.findByRole("textbox", { name: "Amount *" })).toHaveValue("450")
  })

  it("reloads a stale row even if another term of the application still has an overpayment", async () => {
    const otherTerm = {
      ...paymentApplication(second.amountCzk).terms[0]!,
      termId: second.termId,
      name: second.termName,
    }
    let listRequests = 0
    setup([first, second], (input) => {
      if (new Request(input).url.endsWith("/overpayments")) {
        listRequests += 1
        return Promise.resolve(jsonResponse(listRequests === 1 ? [first, second] : [second]))
      }
      return Promise.resolve(
        jsonResponse({
          ...paymentApplication(second.amountCzk),
          refundableTermId: second.termId,
          terms: [paymentApplication(0).terms[0]!, otherTerm],
        }),
      )
    })
    const table = await screen.findByRole("table")
    const staleRow = within(table).getByRole("row", { name: /\b23001\b/ })
    await userEvent.click(within(staleRow).getByRole("button", { name: "Record refund" }))
    const dialog = await screen.findByRole("dialog")
    expect(
      await within(dialog).findByText("There is no remaining overpayment for this term."),
    ).toBeInTheDocument()
    expect(within(dialog).queryByRole("button", { name: "Record refund" })).not.toBeInTheDocument()
    await waitFor(() => expect(staleRow).not.toBeInTheDocument())
    expect(within(table).getByRole("row", { name: /\b23002\b/, hidden: true })).toBeInTheDocument()
  })

  it.each([204, 500])(
    "keeps the dialog state through a full refund with response %s",
    async (status) => {
      const success = vi.spyOn(notify, "success")
      const listRefresh = Promise.withResolvers<void>()
      let hasRecorded = false
      setup([first], async (input) => {
        const request = new Request(input)
        if (request.method === "POST" && request.url.endsWith("/refunds")) {
          hasRecorded = true
          return new Response(null, { status })
        }
        if (request.url.endsWith("/overpayments")) {
          if (hasRecorded && status === 204) await listRefresh.promise
          return jsonResponse(hasRecorded ? [] : [first])
        }
        return jsonResponse(paymentApplication(hasRecorded ? 0 : 700))
      })
      const table = await screen.findByRole("table")
      await userEvent.click(within(table).getByRole("button", { name: "Record refund" }))
      const dialog = await screen.findByRole("dialog")
      await userEvent.click(await within(dialog).findByRole("button", { name: "Record refund" }))

      if (status === 500) {
        expect(await within(dialog).findByRole("alert")).toHaveTextContent(
          "The result of this entry could not be verified.",
        )
        act(() => {
          focusManager.setFocused(false)
          focusManager.setFocused(true)
        })
        await screen.findByRole("heading", { name: "No outstanding overpayments", hidden: true })
        expect(await within(dialog).findByText(/you can refund at most CZK 0/)).toBeInTheDocument()
        expect(within(dialog).queryByText(/No refund to record/)).not.toBeInTheDocument()
        expect(within(dialog).getByRole("alert")).toHaveTextContent("could not be verified")
        await userEvent.click(within(dialog).getByRole("button", { name: "Refresh overview" }))
        expect(success).not.toHaveBeenCalled()
      } else {
        expect(await within(dialog).findByText(/you can refund at most CZK 0/)).toBeInTheDocument()
        expect(within(dialog).queryByText(/No refund to record/)).not.toBeInTheDocument()
        expect(within(dialog).getByRole("button", { name: /Saving/ })).toBeDisabled()
        listRefresh.resolve()
        await waitFor(() =>
          expect(success).toHaveBeenCalledExactlyOnceWith(`Refund recorded: ${formatCzk(700)}`),
        )
      }
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      expect(
        screen.getByRole("heading", { name: "No outstanding overpayments" }),
      ).toBeInTheDocument()
      expect(screen.queryByText("The refund could not be recorded")).not.toBeInTheDocument()
    },
  )

  it("refunds a cancelled term with a kept amount from its row in one refund", async () => {
    const user = userEvent.setup()
    const success = vi.spyOn(notify, "success")
    const application = paymentApplication(1000)
    application.terms = [{ ...application.terms[0]!, retainedCzk: 2000 }]
    const bodies: unknown[] = []
    setup([{ ...first, amountCzk: 1000 }], async (input) => {
      const request = new Request(input)
      if (request.method === "POST") {
        bodies.push(await request.json())
        return jsonResponse({})
      }
      if (request.url.includes("refund-preview")) {
        return jsonResponse({
          overpaymentCzk: 1000,
          retainedCzk: 2000,
          fromRetainedCzk: 500,
          overpaymentAfterCzk: 0,
          retainedAfterCzk: 1500,
        })
      }
      if (request.url.endsWith("/overpayments")) {
        return jsonResponse(bodies.length ? [] : [{ ...first, amountCzk: 1000 }])
      }
      return jsonResponse(application)
    })
    const table = await screen.findByRole("table")
    await user.click(within(table).getByRole("button", { name: "Record refund" }))
    const dialog = await screen.findByRole("dialog")
    await user.type(await within(dialog).findByRole("textbox", { name: "Refund *" }), "1500")
    expect(dialog).toHaveAccessibleName(/Adam Dvořák/)
    await within(dialog).findByText(/Overpayment: .* → /)
    await user.click(within(dialog).getByRole("button", { name: "Record refund" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(bodies).toEqual([
      expect.objectContaining({ amountCzk: 1500, termId: "t1", fromRetained: true }),
    ])
    expect(success).toHaveBeenCalledExactlyOnceWith(`Refund recorded: ${formatCzk(1500)}`)
  })

  it("shows the empty view without a refund action", async () => {
    setup([])
    expect(
      await screen.findByRole("heading", { name: "No outstanding overpayments" }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Record refund" })).not.toBeInTheDocument()
  })
})
