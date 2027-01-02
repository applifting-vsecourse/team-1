import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HTTPError, NetworkError } from "ky"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { RowList } from "@/components/molecules/RowList"
import { formatDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import {
  paymentQueryOptions,
  type PaymentApplication,
} from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { ApplicationHeader } from "@/features/event-overview/components/ApplicationHeader"
import { ParticipantDetails } from "@/features/event-overview/components/ParticipantDetails"
import { PaymentDetail } from "@/features/event-overview/components/PaymentDetail/PaymentDetail"
import { PaymentHistoryLog } from "@/features/event-overview/components/PaymentHistoryLog/PaymentHistoryLog"

const { get, remove, post, patch, put } = vi.hoisted(() => ({
  get: vi.fn(),
  remove: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
}))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, delete: remove, post, patch, put },
}))

type TermInput = {
  id: string
  number: number
  startsOn: string
  endsOn: string
  status: PaymentApplication["terms"][number]["status"]
  priceCzk: number
  paidCzk: number
}
const first: TermInput = {
  id: "t1",
  number: 1,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  status: "CONFIRMED",
  priceCzk: 4900,
  paidCzk: 0,
}
const second: TermInput = {
  id: "t2",
  number: 2,
  startsOn: "2027-07-19",
  endsOn: "2027-07-25",
  status: "CONFIRMED",
  priceCzk: 5600,
  paidCzk: 0,
}

/** A term as the API sends it: every amount follows from the price, the status and what is paid. */
const term = (input: TermInput): PaymentApplication["terms"][number] => {
  const dueCzk = input.status === "CONFIRMED" ? input.priceCzk : 0
  const owedCzk = dueCzk - input.paidCzk
  const paymentStatus =
    dueCzk === 0 && input.paidCzk === 0
      ? "NOTHING_DUE"
      : owedCzk < 0
        ? "OVERPAID"
        : owedCzk === 0
          ? "PAID"
          : input.paidCzk === 0
            ? "UNPAID"
            : "PARTIALLY_PAID"
  return {
    termId: input.id,
    termNumber: input.number,
    name: null,
    variableSymbol: String(12000 + input.number),
    status: input.status,
    priceCzk: input.priceCzk,
    startsOn: input.startsOn,
    endsOn: input.endsOn,
    dueCzk,
    paidCzk: input.paidCzk,
    owedCzk,
    refundableCzk: Math.max(0, -owedCzk),
    retainedCzk: 0,
    retainedOn: null,
    paymentStatus,
    paymentDueAt: null,
    paymentReminderSentAt: null,
    paymentReminderDeliveredAt: null,
    paymentReminderSentByName: null,
  }
}

const receipt = (id: string, createdAt: string, rows: { termId: string; amountCzk: number }[]) => ({
  id,
  amountCzk: rows.reduce((sum, row) => sum + row.amountCzk, 0),
  createdAt,
  recordedByName: "Eva",
  cancelledAt: null,
  correctsReceiptId: null,
  isSummary: rows.length > 1,
  rows,
})

const application = (
  inputs: TermInput[],
  payments: PaymentApplication["payments"] = [],
): PaymentApplication => {
  const terms = inputs.map(term)
  const amountDueCzk = terms.reduce((sum, item) => sum + item.dueCzk, 0)
  const amountPaidCzk = terms.reduce((sum, item) => sum + item.paidCzk, 0)
  return {
    id: "a1",
    eventId: "e1",
    eventName: "Camp",
    firstName: "Adam",
    lastName: "Test",
    individualAccommodation: false,
    accommodationRequest: null,
    code: "C-0047",
    birthDate: "2011-05-04",
    gender: "MALE",
    email: "eva.mala@example.cz",
    phone: "+420777123456",
    pronouns: null,
    isEditable: true,
    nextReminderAttemptInMs: null,
    paymentReminderDisabledAt: null,
    paymentReminderDisabledByName: null,
    bankAccount: "123456789/0000",
    amountDueCzk,
    amountPaidCzk,
    amountOwedCzk: amountDueCzk - amountPaidCzk,
    refundableTermId: terms.find((item) => item.refundableCzk > 0)?.termId ?? null,
    payableCzk: terms.reduce((sum, item) => sum + Math.max(0, item.owedCzk), 0),
    terms,
    payments,
  }
}

const cancelledPayment = (paidCzk: number, retainedCzk: number): PaymentApplication => {
  const base = application([{ ...first, status: "CANCELLED", paidCzk }])
  const refundableCzk = paidCzk - retainedCzk
  const cancelled = base.terms[0]!
  return {
    ...base,
    amountOwedCzk: -refundableCzk,
    refundableTermId: refundableCzk ? cancelled.termId : null,
    terms: [
      {
        ...cancelled,
        retainedCzk,
        retainedOn: retainedCzk ? "2026-03-05" : null,
        refundableCzk,
        owedCzk: -refundableCzk,
        paymentStatus: refundableCzk ? "OVERPAID" : "NOTHING_DUE",
      },
    ],
  }
}

const historyItems = () =>
  within(screen.getByRole("list", { name: "Payment history" })).getAllByRole("listitem")
const historyItem = (text: RegExp) => historyItems().find((item) => text.test(item.textContent))!

/** The detail together with the page its „Payment history“ link leads to: both read the same data. */
function PaymentDetailUnderTest() {
  const query = useQuery(paymentQueryOptions("a1"))
  return (
    <>
      <ApplicationHeader query={query} />
      <PaymentDetail query={query} />
      {query.data ? (
        <>
          <RowList>
            <ParticipantDetails
              application={query.data}
              hasIconEdit
            />
          </RowList>
          <PaymentHistoryLog
            application={query.data}
            subtitle={null}
          />
        </>
      ) : null}
    </>
  )
}

function setup() {
  const root = createRootRoute({ component: PaymentDetailUnderTest })
  const route = createRoute({ getParentRoute: () => root, path: "/" })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return client
}
const respondWith = (data: () => PaymentApplication) =>
  get.mockReturnValue({ json: () => Promise.resolve(data()) })
const card = (dates: string): HTMLElement =>
  screen.getByRole("heading", { name: new RegExp(dates) }).closest("[data-slot='card']")!

beforeEach(() => {
  vi.clearAllMocks()
  post.mockReturnValue({
    json: () =>
      Promise.resolve({
        amountOwedCzk: 999,
        terms: [
          { termId: "t1", owedCzk: 777, changeCzk: 500, newPaymentDueAt: "2027-03-20T23:00:00Z" },
          { termId: "t2", owedCzk: 222, changeCzk: -700 },
        ],
      }),
  })
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {
        return undefined
      }
      unobserve() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
})

// Radix portals the menu out of the line, so its item is looked up on the whole screen.
async function pickAction(
  user: ReturnType<typeof userEvent.setup>,
  line: HTMLElement,
  name: "Edit" | "Cancel record",
) {
  await user.click(within(line).getByRole("button", { name: /^More actions/ }))
  await user.click(await screen.findByRole("menuitem", { name }))
}

describe("PaymentDetail", () => {
  it("shows the application code below the participant's name", async () => {
    respondWith(() => application([first]))
    setup()

    expect(await screen.findByRole("heading", { name: "Adam Test" })).toBeVisible()
    expect(screen.getByText("application C-0047", { exact: true })).toBeVisible()
  })

  it("shows the participant's saved pronouns in their details", async () => {
    respondWith(() => ({ ...application([first]), pronouns: "they/them" }))
    setup()
    expect(await screen.findByText("4 May 2011 · Male · they/them")).toBeVisible()
  })

  it("shows the applicant's request for individual accommodation and its note (US-38)", async () => {
    respondWith(() => ({
      ...application([first]),
      individualAccommodation: true,
      accommodationRequest: "Ground floor, please.",
    }))
    setup()

    expect(await screen.findByText("Individual accommodation")).toBeVisible()
    expect(screen.getByText("Note")).toBeVisible()
    expect(screen.queryByText("Request")).not.toBeInTheDocument()
    expect(screen.getByText(/Ground floor, please\./)).toBeVisible()
  })

  it("hides the individual accommodation row when there is no request (#544)", async () => {
    respondWith(() => application([first]))
    setup()

    expect(await screen.findByText("4 May 2011 · Male")).toBeVisible()
    expect(screen.queryByText("Individual accommodation")).not.toBeInTheDocument()
    expect(screen.queryByText(/no request for individual accommodation/)).not.toBeInTheDocument()
  })

  it("shows the participant's date of birth, gender and the applicant's contact", async () => {
    respondWith(() => application([first]))
    setup()

    expect(await screen.findByText("4 May 2011 · Male")).toBeVisible()
    expect(screen.getByText("Applicant")).toBeInTheDocument()
    expect(screen.getByText(/eva\.mala@example\.cz/)).toBeInTheDocument()
    expect(screen.getByText(/\+420777123456/)).toBeInTheDocument()
  })

  it("says the phone is not provided when the application has none (#515)", async () => {
    respondWith(() => ({ ...application([first]), phone: null }))
    setup()

    expect(await screen.findByText(/No phone provided/)).toBeInTheDocument()
  })

  it("offers the edit button only while the application can be edited (#515)", async () => {
    respondWith(() => application([first]))
    setup()
    expect(await screen.findByRole("button", { name: "Edit details: Adam Test" })).toBeVisible()
  })

  it("opens the participant edit as a modal, not a full-screen page, on a phone (#754)", async () => {
    respondWith(() => application([first]))
    setup()
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Edit details: Adam Test" }))
    const dialog = await screen.findByRole("dialog")
    expect(dialog.className).not.toContain("max-sm:h-dvh")
    expect(dialog.className).not.toContain("max-sm:rounded-none")
  })

  it("keeps Edit and Cancel record in the line's ⋯ menu and gives the focus back (#755)", async () => {
    respondWith(() =>
      application(
        [{ ...first, paidCzk: 500 }, second],
        [receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 500 }])],
      ),
    )
    setup()
    const user = userEvent.setup()
    const history = await screen.findByRole("list", { name: "Payment history" })
    const trigger = within(history).getByRole("button", {
      name: /^More actions: Payment · CZK\s500 · /,
    })
    await user.click(trigger)
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Edit",
      "Cancel record",
    ])
    expect(screen.getByRole("menuitem", { name: "Cancel record" })).toHaveAttribute(
      "data-variant",
      "destructive",
    )
    await user.click(screen.getByRole("menuitem", { name: "Cancel record" }))
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Back" }))
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it("hides the edit button when the application can no longer be edited (#515)", async () => {
    respondWith(() => ({ ...application([first]), isEditable: false }))
    setup()
    expect(await screen.findByText("4 May 2011 · Male")).toBeVisible()
    expect(
      screen.queryByRole("button", { name: "Edit details: Adam Test" }),
    ).not.toBeInTheDocument()
  })

  it("keeps a draft correction open when refreshing payment details fails", async () => {
    respondWith(() =>
      application(
        [{ ...first, paidCzk: 500 }],
        [receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 500 }])],
      ),
    )
    const client = setup()
    const user = userEvent.setup()
    await pickAction(user, await screen.findByRole("list", { name: "Payment history" }), "Edit")
    const amount = screen.getByRole("textbox", { name: "New amount *" })
    await user.clear(amount)
    await user.type(amount, "60")

    get.mockReturnValue({ json: () => Promise.reject(new Error("offline")) })
    const queryKey = overviewKeys.paymentsOf("a1")
    await act(() => client.refetchQueries({ queryKey, exact: true }))
    expect(client.getQueryState(queryKey)?.status).toBe("error")
    await user.type(amount, "0")
    expect(screen.getByRole("textbox", { name: "New amount *" })).toHaveValue("600")
  })

  it("prefills a payment correction and submits the replacement for a different term", async () => {
    respondWith(() =>
      application(
        [{ ...first, paidCzk: 500 }, second],
        [receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 500 }])],
      ),
    )
    patch.mockResolvedValue(undefined)
    setup()
    const user = userEvent.setup()
    await pickAction(user, await screen.findByRole("list", { name: "Payment history" }), "Edit")
    const dialog = screen.getByRole("dialog")
    expect(dialog).toHaveTextContent("recorded " + formatDateTime("2027-03-10T12:00:00Z"))
    expect(within(dialog).getByRole("textbox", { name: "New amount *" })).toHaveValue("500")
    expect(within(dialog).getByText("Nothing changes yet.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Save correction" })).toBeDisabled()
    await user.clear(within(dialog).getByRole("textbox", { name: "New amount *" }))
    await user.type(within(dialog).getByRole("textbox", { name: "New amount *" }), "600")
    expect(await within(dialog).findByText(/Term debt: .*777/)).toBeInTheDocument()
    expect(post).toHaveBeenCalledWith(
      "organizer/applications/a1/payments/p1/preview",
      expect.objectContaining({ json: { amountCzk: 600, termId: "t1" } }),
    )
    await user.clear(within(dialog).getByRole("textbox", { name: "New amount *" }))
    await user.type(within(dialog).getByRole("textbox", { name: "New amount *" }), "700")
    await user.click(within(dialog).getByRole("combobox", { name: "Term *" }))
    await user.click(screen.getByRole("option", { name: /19–25 Jul 2027/ }))
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Save correction" })).toBeEnabled(),
    )
    await user.click(within(dialog).getByRole("button", { name: "Save correction" }))
    await waitFor(() => expect(patch).toHaveBeenCalledOnce())
    const [url, options] = patch.mock.calls[0] as [
      string,
      { json: { requestId: string; amountCzk: number; termId: string } },
    ]
    expect(url).toBe("organizer/applications/a1/payments/p1")
    expect(options.json).toMatchObject({
      amountCzk: 700,
      termId: "t2",
      expectedDueDates: [{ termId: "t1", dueAt: "2027-03-20T23:00:00Z" }],
    })
    expect(options.json.requestId).toMatch(/[0-9a-f-]{36}/)
    expect(await screen.findByRole("list", { name: "Payment history" })).toBeVisible()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Correction result" })).not.toBeInTheDocument()
  })

  it("shows loading in the preview's space and waits for the current result before saving", async () => {
    respondWith(() =>
      application(
        [{ ...first, paidCzk: 500 }],
        [receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 500 }])],
      ),
    )
    setup()
    const user = userEvent.setup()
    await pickAction(user, await screen.findByRole("list", { name: "Payment history" }), "Edit")
    const dialog = within(screen.getByRole("dialog"))
    const amount = dialog.getByRole("textbox", { name: "New amount *" })
    const save = dialog.getByRole("button", { name: "Save correction" })
    await user.clear(amount)
    await user.type(amount, "600")
    expect(await dialog.findByText(/Term debt: .*777/)).toBeVisible()

    const pending = Promise.withResolvers<unknown>()
    post.mockReturnValueOnce({ json: () => pending.promise })
    await user.type(amount, "1")
    expect(dialog.getByText("After correction")).toBeVisible()
    expect(dialog.getByText("Loading preview…")).toBeVisible()
    expect(dialog.getByText(/Term debt: .*777/).parentElement).toHaveClass("invisible")
    expect(save).toBeDisabled()
    await user.keyboard("{Enter}")
    expect(patch).not.toHaveBeenCalled()

    pending.resolve({
      amountOwedCzk: 888,
      terms: [{ termId: "t1", owedCzk: 888, changeCzk: 400 }],
    })
    expect(await dialog.findByText(/Term debt: .*888/)).toBeVisible()
    expect(dialog.queryByText("Loading preview…")).not.toBeInTheDocument()
    expect(save).toBeEnabled()
  })

  it("reloads payment history without previewing the cancelled original after a lost correction response", async () => {
    const original = receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 500 }])
    const data = application([{ ...first, paidCzk: 500 }], [original])
    let isCommitted = false
    get.mockImplementation((path: string) => ({
      json: () => {
        if (!path.endsWith("/payments")) return Promise.resolve([])
        return Promise.resolve(
          isCommitted
            ? { ...data, payments: [{ ...original, cancelledAt: "2027-03-11T08:00:00Z" }] }
            : data,
        )
      },
    }))
    post.mockImplementation(() => ({
      json: () =>
        isCommitted
          ? Promise.reject(new Error("Cannot preview a cancelled receipt"))
          : Promise.resolve({
              amountOwedCzk: 4400,
              terms: [{ termId: "t1", owedCzk: 4400, changeCzk: 0 }],
            }),
    }))
    patch.mockImplementation(() => {
      isCommitted = true
      return Promise.reject(new NetworkError(new Request("https://example.test/payment")))
    })
    setup()
    const user = userEvent.setup()
    await pickAction(user, await screen.findByRole("list", { name: "Payment history" }), "Edit")
    const dialog = within(screen.getByRole("dialog"))
    await user.clear(dialog.getByRole("textbox", { name: "New amount *" }))
    await user.type(dialog.getByRole("textbox", { name: "New amount *" }), "400")
    const save = dialog.getByRole("button", { name: "Save correction" })
    await waitFor(() => expect(save).toBeEnabled())
    const previews = post.mock.calls.length
    await user.click(save)
    await user.click(await dialog.findByRole("button", { name: "Refresh history" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(patch).toHaveBeenCalledOnce()
    expect(post).toHaveBeenCalledTimes(previews)
    expect(
      get.mock.calls.filter(([path]) => path === "organizer/applications/a1/payments"),
    ).toHaveLength(2)
  })

  it("previews the remaining overpayment when correcting a refund", async () => {
    post.mockReturnValue({
      json: () =>
        Promise.resolve({
          amountOwedCzk: -300,
          terms: [{ termId: "t1", owedCzk: -300, changeCzk: -200 }],
        }),
    })
    respondWith(() =>
      application(
        [{ ...first, paidCzk: 5000 }],
        [receipt("r1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: -400 }])],
      ),
    )
    setup()
    const user = userEvent.setup()
    await pickAction(user, await screen.findByRole("list", { name: "Payment history" }), "Edit")
    const dialog = screen.getByRole("dialog")
    const amount = within(dialog).getByRole("textbox", { name: "New amount *" })
    await user.clear(amount)
    await user.type(amount, "200")
    expect(dialog).toHaveTextContent(/Overpayment for this term after correction:.*300/)
  })

  it("marks the original as corrected and offers actions only on the replacement", async () => {
    const original = {
      ...receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 500 }]),
      cancelledAt: "2027-03-11T12:00:00Z",
    }
    const replacement = {
      ...receipt("p2", "2027-03-11T12:00:00Z", [{ termId: "t1", amountCzk: 700 }]),
      correctsReceiptId: "p1",
    }
    respondWith(() => application([{ ...first, paidCzk: 700 }, second], [original, replacement]))
    setup()
    await screen.findByRole("list", { name: "Payment history" })
    expect(historyItem(/Corrected · original entry/)).toHaveTextContent(/500/)
    expect(historyItem(/Correction$|Correction12|Correction\S/)).toHaveTextContent(/700/)
    expect(
      within(screen.getByRole("list", { name: "Payment history" })).getAllByRole("button", {
        name: /^More actions/,
      }),
    ).toHaveLength(1)
  })

  it("shows the debt of each term separately, with its own variable symbol (500 + 700 CZK)", async () => {
    respondWith(() =>
      application([
        { ...first, paidCzk: 4400 },
        { ...second, paidCzk: 4900 },
      ]),
    )
    setup()

    const one = await screen.findByRole("heading", { name: /12–18 Jul 2027/ })
    const whole = within(screen.getByRole("group", { name: "Whole application" }))
    expect(whole.getByText("Left to pay").nextSibling).toHaveTextContent("1,200")
    expect(whole.queryByText("Overpayment")).toBeNull()
    expect(screen.getByRole("button", { name: "Record refund" })).toBeDisabled()
    expect(screen.getByText("No refund to record: no term is overpaid.")).toBeVisible()
    const cardOne = one.closest<HTMLElement>("[data-slot='card']")!
    const cardTwo = card("19–25 Jul 2027")
    expect(within(cardOne).getByText("Partly paid")).toBeInTheDocument()
    expect(within(cardOne).getByText("Remaining").nextSibling).toHaveTextContent("500")
    expect(within(cardOne).getByText("12001")).toBeInTheDocument()
    expect(within(cardTwo).getByText("Remaining").nextSibling).toHaveTextContent("700")
    expect(within(cardTwo).getByText("12002")).toBeInTheDocument()
    expect(whole.getByText("123456789/0000")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Copy account number" })).toHaveLength(1)
    // One button per term with a debt, and one for the whole application under the cards.
    expect(screen.getAllByRole("button", { name: "Record payment for the term" })).toHaveLength(2)
    expect(screen.getByRole("button", { name: "Record payment" })).toBeInTheDocument()
  })

  it("shows paid and waitlisted terms with the same payment fields and the applicable action", async () => {
    respondWith(() =>
      application(
        [
          { ...first, paidCzk: 4900 },
          { ...second, status: "WAITLISTED" },
        ],
        [receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 4900 }])],
      ),
    )
    setup()
    await screen.findByRole("heading", { name: "12–18 Jul 2027" })
    const paid = within(card("12–18 Jul 2027"))
    expect(paid.getByText("Paid", { selector: "[data-slot=badge]" })).toBeVisible()
    expect(paid.getByText("12001")).toBeVisible()
    expect(paid.getByRole("button", { name: "Record payment for the term" })).toHaveAttribute(
      "data-variant",
      "outline",
    )
    const waitlisted = within(card("19–25 Jul 2027"))
    expect(waitlisted.getByText("Waitlisted")).toBeVisible()
    expect(waitlisted.getByText("Remaining").nextSibling).toHaveTextContent("CZK 0")
    expect(waitlisted.getByRole("button", { name: "Copy variable symbol" })).toBeVisible()
    expect(waitlisted.queryByRole("button", { name: "Record payment for the term" })).toBeNull()
  })

  it("lists the term confirmed later, with its debt, before the paid one", async () => {
    // The first term is paid; the second was confirmed afterwards, so the debt is only on it.
    respondWith(() =>
      application(
        [{ ...first, paidCzk: 4900 }, { ...second }],
        [receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 4900 }])],
      ),
    )
    setup()
    const paid = await screen.findByRole("heading", { name: /12–18 Jul 2027/ })
    const unpaid = screen.getByRole("heading", { name: /19–25 Jul 2027/ })
    expect(within(card("19–25 Jul 2027")).getByText("Remaining").nextSibling).toHaveTextContent(
      "5,600",
    )
    expect(screen.getAllByRole("button", { name: "Record payment for the term" })).toHaveLength(2)
    expect(unpaid.compareDocumentPosition(paid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("shows both paid terms and keeps their secondary recording actions", async () => {
    respondWith(() =>
      application([
        { ...first, paidCzk: 4900 },
        { ...second, paidCzk: 5600 },
      ]),
    )
    setup()
    expect(await screen.findAllByText("Paid", { selector: "[data-slot=badge]" })).toHaveLength(2)
    expect(screen.getAllByRole("button", { name: "Record payment for the term" })).toHaveLength(2)
  })

  it("records a payment for the chosen term only", async () => {
    respondWith(() =>
      application([
        { ...first, paidCzk: 4400 },
        { ...second, paidCzk: 4900 },
      ]),
    )
    post.mockResolvedValue(undefined)
    setup()
    const user = userEvent.setup()
    await screen.findByRole("heading", { name: /12–18 Jul 2027/ })

    await user.click(
      within(card("19–25 Jul 2027")).getByRole("button", { name: "Record payment for the term" }),
    )
    const dialog = screen.getByRole("dialog")
    expect(dialog).toHaveTextContent("19–25 Jul 2027")
    expect(dialog).toHaveTextContent(/Left to pay.*700/)
    await user.click(within(dialog).getByRole("button", { name: "Record payment" }))

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("organizer/applications/a1/payments", {
        json: { requestId: expect.any(String) as unknown, amountCzk: 700, termId: "t2" },
      }),
    )
  })

  it("shows nothing due, no card to pay and no record button without a confirmed term", async () => {
    respondWith(() => application([{ ...first, status: "WAITLISTED" }]))
    setup()
    expect(await screen.findByText("Nothing due yet")).toBeInTheDocument()
    expect(within(card("12–18 Jul 2027")).getByText("Waitlisted")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Record payment/ })).not.toBeInTheDocument()
  })

  it("records one summary payment for an unpaid application without choosing a term", async () => {
    respondWith(() => application([first, second]))
    post.mockResolvedValue(undefined)
    setup()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Record payment" }))
    expect(screen.getByRole("combobox", { name: "Term" })).toHaveTextContent(
      "Whole application (summary)",
    )
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    expect(screen.getByRole("button", { name: "Confirm" })).toBeDisabled()
    await user.click(screen.getByRole("radio", { name: "Payment" }))
    await user.click(screen.getByRole("button", { name: "Record payment" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(post).toHaveBeenCalledWith("organizer/applications/a1/payments", {
      json: { requestId: expect.any(String) as unknown, amountCzk: 10500 },
    })
  })

  it("shows no payments and links back to the correct event's applications", async () => {
    respondWith(() => application([first]))
    setup()
    expect(await screen.findByRole("heading", { name: "Adam Test" })).toBeInTheDocument()
    expect(screen.getByText(/application C-0047/)).toBeInTheDocument()
    expect(screen.getByText("No payment recorded yet.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Back to applications" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/applications",
    )
  })

  it("lists the history per term with the date, term, method, amount and author", async () => {
    respondWith(() =>
      application(
        [
          { ...first, paidCzk: 4400 },
          { ...second, paidCzk: 4900 },
        ],
        [
          receipt("p1", "2027-05-04T12:00:00Z", [
            { termId: "t1", amountCzk: 2400 },
            { termId: "t2", amountCzk: 4900 },
          ]),
          receipt("p2", "2027-05-18T12:00:00Z", [{ termId: "t1", amountCzk: 2000 }]),
        ],
      ),
    )
    setup()
    await screen.findByRole("list", { name: "Payment history" })

    const rows = historyItems()
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent(/Payment · CZK 2,400/)
    expect(rows[0]).toHaveTextContent(/12–18 Jul 2027/)
    expect(rows[1]).toHaveTextContent(/19–25 Jul 2027/)
    expect(rows[1]).toHaveTextContent(/4,900/)
    expect(rows[2]).toHaveTextContent(/2,000/)
    expect(rows[2]).toHaveTextContent(/18 May 2027.* · Eva$/)
  })

  it("shows the date and every affected term before cancelling a split receipt", async () => {
    const split = receipt("split", "2027-03-12T12:00:00Z", [
      { termId: "t1", amountCzk: 400 },
      { termId: "t2", amountCzk: 800 },
    ])
    respondWith(() =>
      application(
        [
          { ...first, paidCzk: 400 },
          { ...second, paidCzk: 800 },
        ],
        [split],
      ),
    )
    setup()
    const user = userEvent.setup()
    await screen.findByRole("list", { name: "Payment history" })
    const row = historyItem(/400/)
    await pickAction(user, row, "Cancel record")
    const dialog = screen.getByRole("dialog")
    expect(
      within(dialog).getByRole("heading", { name: /Receipt dated.*12 Mar 2027/ }),
    ).toBeVisible()
    expect(within(dialog).getByText(/^Total/)).toHaveTextContent(/1,200/)
    expect(within(dialog).getByText("The whole receipt will be cancelled")).toBeVisible()
    const parts = within(dialog).getAllByRole("listitem")
    expect(parts).toHaveLength(2)
    expect(parts[0]).toHaveTextContent(/400/)
    expect(parts[1]).toHaveTextContent(/800/)
    expect(remove).not.toHaveBeenCalled()
  })

  it("confirms cancellation of one receipt and preserves the other receipts", async () => {
    const payments = [
      receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 3000 }]),
      receipt("p2", "2027-03-12T12:00:00Z", [{ termId: "t1", amountCzk: 1000 }]),
    ]
    let data = application([{ ...first, paidCzk: 4000 }], payments)
    respondWith(() => data)
    remove.mockImplementation(() => {
      data = application([{ ...first, paidCzk: 3000 }], [payments[0]!])
      return Promise.resolve()
    })
    const success = vi.spyOn(notify, "success")
    setup()
    const user = userEvent.setup()
    await screen.findByRole("list", { name: "Payment history" })
    const row = historyItem(/1,000/)
    await pickAction(user, row, "Cancel record")
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText(/After cancellation, debt:.*1,900/)).toBeInTheDocument()
    expect(remove).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole("button", { name: "Back" }))
    expect(remove).not.toHaveBeenCalled()
    await pickAction(user, row, "Cancel record")
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel record" }),
    )
    await waitFor(() =>
      expect(remove).toHaveBeenCalledWith("organizer/applications/a1/payments/p2"),
    )
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(historyItems()).toHaveLength(1)
    expect(historyItem(/3,000/)).toBeInTheDocument()
    // The cancelled line took its ⋯ button with it: the focus must not fall to the page.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Payment history" })).toHaveFocus(),
    )
    expect(success).toHaveBeenCalledExactlyOnceWith(`Record cancelled: ${formatCzk(1000)}`)
    success.mockRestore()
  })

  it("keeps the cancellation open with an Alert and shows no toast when it fails", async () => {
    const payment = receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 3000 }])
    respondWith(() => application([{ ...first, paidCzk: 3000 }], [payment]))
    remove.mockRejectedValueOnce(new Error("The record could not be cancelled"))
    const success = vi.spyOn(notify, "success")
    setup()
    const user = userEvent.setup()
    await screen.findByRole("list", { name: "Payment history" })
    await pickAction(user, historyItem(/3,000/), "Cancel record")
    const dialog = screen.getByRole("dialog")
    await user.click(within(dialog).getByRole("button", { name: "Cancel record" }))
    const error = await within(dialog).findByText("The record could not be cancelled")
    expect(error.closest("[data-slot='alert']")).toBeInTheDocument()
    expect(success).not.toHaveBeenCalled()
    success.mockRestore()
  })

  it("records a refund of an overpayment of a term, clears it and previews cancelling the refund", async () => {
    const receiptOfTerm = receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 5400 }])
    const refund = receipt("r1", "2027-03-12T12:00:00Z", [{ termId: "t1", amountCzk: -500 }])
    let data = application([{ ...first, paidCzk: 5400 }], [receiptOfTerm])
    respondWith(() => data)
    post.mockImplementation(() => {
      data = application([{ ...first, paidCzk: 4900 }], [receiptOfTerm, refund])
      return Promise.resolve()
    })
    setup()
    const user = userEvent.setup()
    await user.click((await screen.findAllByRole("button", { name: "Record refund" }))[0]!)
    expect(screen.getByRole("radio", { name: "Refund" })).toBeChecked()
    await user.click(screen.getByRole("button", { name: "Record refund" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(post).toHaveBeenCalledWith("organizer/applications/a1/payments/refunds", {
      json: { requestId: expect.any(String) as unknown, amountCzk: 500, termId: "t1" },
    })
    const row = historyItem(/Refund ·/)
    expect(row).toHaveTextContent(/-.*500/)
    await pickAction(user, row, "Cancel record")
    expect(screen.getByRole("dialog")).toHaveTextContent("Cancel this refund record?")
    expect(screen.getByRole("dialog")).toHaveTextContent(
      /After cancellation, overpayment remaining:.*500/,
    )
  })

  it.each(["Record", "Edit"])(
    "refreshes the limit without replacing the %s draft",
    async (action) => {
      const user = userEvent.setup()
      const retainedCzk = action === "Edit" ? 500 : 0
      const payment = (paidCzk: number) => cancelledPayment(paidCzk, retainedCzk)
      respondWith(() => payment(2000))
      const client = setup()
      await user.click(await screen.findByRole("button", { name: action + " kept amount" }))
      const field = screen.getByLabelText("Kept amount *")
      await user.clear(field)
      await user.type(field, "2500")
      const dialog = within(screen.getByRole("dialog"))
      const date = dialog.getByLabelText("Date *")
      await user.clear(date)
      await user.type(date, "12/04/2026")
      await user.tab()
      await user.click(
        dialog.getByRole("button", { name: action === "Edit" ? "Save" : "Record amount" }),
      )
      const oldError = /cannot be higher than the overpayment of CZK 2,000/
      expect(await dialog.findByText(oldError)).toBeVisible()
      client.setQueryData(paymentQueryOptions("a1").queryKey, payment(3000))
      expect(await screen.findByText(/(At most|Overpayment): CZK 3,000/)).toBeVisible()
      await waitFor(() => expect(dialog.queryByText(oldError)).not.toBeInTheDocument())
      expect(dialog.getByLabelText("Kept amount *")).toHaveValue("2,500")
      expect(date).toHaveValue("12/04/2026")
      client.setQueryData(paymentQueryOptions("a1").queryKey, payment(2200))
      expect(
        await dialog.findByText(/cannot be higher than the overpayment of CZK 2,200/),
      ).toBeVisible()
    },
  )

  it("updates the edit and delete actions together when the kept amount changes elsewhere", async () => {
    const user = userEvent.setup()
    respondWith(() => cancelledPayment(2000, 500))
    const client = setup()
    await user.click(await screen.findByRole("button", { name: "Edit kept amount" }))
    const dialog = within(screen.getByRole("dialog"))
    const key = paymentQueryOptions("a1").queryKey
    client.setQueryData(key, cancelledPayment(2000, 0))
    expect(await dialog.findByRole("heading", { name: "Record kept amount" })).toBeVisible()
    expect(dialog.queryByRole("button", { name: "Delete kept amount" })).not.toBeInTheDocument()
    expect(dialog.getByLabelText("Kept amount *")).toHaveValue("500")

    client.setQueryData(key, cancelledPayment(2000, 800))
    expect(await dialog.findByRole("heading", { name: "Edit kept amount" })).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Delete kept amount" }))
    expect(screen.getByRole("dialog")).toHaveTextContent("Overpayment: CZK 1,200 → CZK 2,000")
  })

  it("keeps the write action and full limit when the balance refreshes during a save", async () => {
    const user = userEvent.setup()
    const saving = Promise.withResolvers<void>()
    put.mockReturnValueOnce(saving.promise)
    respondWith(() => cancelledPayment(2000, 0))
    const client = setup()
    await user.click(await screen.findByRole("button", { name: "Record kept amount" }))
    const dialog = within(screen.getByRole("dialog"))
    await user.click(dialog.getByRole("button", { name: "Record amount" }))
    await waitFor(() => expect(put).toHaveBeenCalledOnce())
    client.setQueryData(paymentQueryOptions("a1").queryKey, cancelledPayment(2000, 2000))
    await screen.findByText("Edit kept amount")
    expect(dialog.getByRole("heading", { name: "Record kept amount" })).toBeVisible()
    expect(dialog.getByText(/Overpayment: CZK 2,000/)).toBeVisible()
    expect(dialog.queryByRole("button", { name: "Delete kept amount" })).not.toBeInTheDocument()
    saving.resolve()
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("keeps the original overpayment in the delete confirmation across a refresh", async () => {
    const user = userEvent.setup()
    respondWith(() => cancelledPayment(2000, 500))
    const client = setup()
    await user.click(await screen.findByRole("button", { name: "Edit kept amount" }))
    await user.click(screen.getByRole("button", { name: "Delete kept amount" }))
    client.setQueryData(paymentQueryOptions("a1").queryKey, cancelledPayment(2000, 0))
    await screen.findByText("Record kept amount")
    expect(screen.getByRole("dialog")).toHaveTextContent("Overpayment: CZK 1,500 → CZK 2,000")
  })

  it("offers to keep part of a cancelled term's overpayment and to refund it", async () => {
    const cancelled: TermInput = { ...first, status: "CANCELLED", paidCzk: 2000 }
    respondWith(() => application([cancelled]))
    setup()

    await screen.findByRole("heading", { name: /12–18 Jul 2027/ })
    const view = within(card("12–18 Jul 2027"))
    expect(view.getByText("Kept")).toBeVisible()
    await userEvent.setup().click(view.getByRole("button", { name: "Record kept amount" }))

    expect(await screen.findByRole("heading", { name: "Record kept amount" })).toBeVisible()
  })

  it("offers to edit the kept amount and keeps the refund's starting balance across a refresh", async () => {
    respondWith(() => cancelledPayment(1000, 1000))
    const client = setup()

    await screen.findByRole("heading", { name: /12–18 Jul 2027/ })
    const view = within(card("12–18 Jul 2027"))
    expect(view.getByRole("button", { name: "Edit kept amount" })).toBeVisible()
    expect(view.queryByRole("button", { name: "Record kept amount" })).not.toBeInTheDocument()
    // The overpayment is used up, so the refund comes from the kept amount.
    await userEvent.setup().click(view.getByRole("button", { name: "Record refund" }))
    expect(await screen.findByLabelText("Refund *")).toBeVisible()

    client.setQueryData(paymentQueryOptions("a1").queryKey, cancelledPayment(300, 300))
    await waitFor(() => expect(view.getByText("Kept").nextSibling).toHaveTextContent("CZK 300"))
    expect(screen.getByRole("dialog")).toHaveTextContent("Kept: CZK 1,000")
  })

  it.each(["card", "bottom"])(
    "records the same split from the %s refund button",
    async (action) => {
      const user = userEvent.setup()
      get.mockImplementation((path: string) => ({
        json: () =>
          Promise.resolve(
            path.endsWith("/refund-preview")
              ? {
                  overpaymentCzk: 1000,
                  retainedCzk: 2000,
                  fromRetainedCzk: 500,
                  overpaymentAfterCzk: 0,
                  retainedAfterCzk: 1500,
                }
              : cancelledPayment(3000, 2000),
          ),
      }))
      post.mockResolvedValue(undefined)
      setup()

      const actions = await screen.findAllByRole("button", { name: "Record refund" })
      expect(actions).toHaveLength(2)
      await user.click(actions[action === "card" ? 0 : 1]!)
      expect(screen.getByRole("dialog")).toHaveTextContent(/Overpayment: .*1,000.* · Kept: .*2,000/)
      expect(screen.queryByRole("radio", { name: "Refund" })).not.toBeInTheDocument()
      await user.click(screen.getByLabelText("Refund *"))
      await user.paste("1500")
      expect(
        await screen.findByText(/Overpayment: CZK 1,000 → CZK 0 · Kept: CZK 2,000 → CZK 1,500/),
      ).toBeVisible()
      expect(get).toHaveBeenCalledWith(
        "organizer/applications/a1/payments/refund-preview",
        expect.objectContaining({
          searchParams: { amountCzk: 1500, termId: "t1" },
        }),
      )
      expect(post).not.toHaveBeenCalled()
      await user.click(screen.getByRole("button", { name: "Record refund" }))
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      expect(post).toHaveBeenCalledExactlyOnceWith("organizer/applications/a1/payments/refunds", {
        json: {
          requestId: expect.any(String) as unknown,
          amountCzk: 1500,
          termId: "t1",
          fromRetained: true,
          expectedOverpaymentCzk: 1000,
          expectedRetainedCzk: 2000,
        },
      })
    },
  )

  it("switches between a regular and a combined refund when the organizer chooses another term", async () => {
    const user = userEvent.setup()
    const data = cancelledPayment(3000, 2000)
    const ordinary = term({ ...second, paidCzk: 6100 })
    respondWith(() => ({
      ...data,
      terms: [...data.terms, ordinary],
      refundableTermId: ordinary.termId,
    }))
    setup()
    await user.click((await screen.findAllByRole("button", { name: "Record refund" })).at(-1)!)
    expect(screen.getByLabelText("Amount *")).toHaveValue("500")
    await user.click(screen.getByRole("combobox", { name: "Term *" }))
    await user.click(screen.getByRole("option", { name: /12–18 Jul 2027/ }))
    expect(screen.getByLabelText("Refund *")).toHaveValue("")
    expect(screen.getByRole("dialog")).toHaveTextContent(/Overpayment: .*1,000.* · Kept: .*2,000/)
    await user.click(screen.getByRole("combobox", { name: "Term *" }))
    await user.click(screen.getByRole("option", { name: /19–25 Jul 2027/ }))
    expect(screen.getByLabelText("Amount *")).toHaveValue("500")
    expect(screen.queryByLabelText("Refund *")).not.toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it("requires a split if another organizer adds a kept amount while the refund is open", async () => {
    const user = userEvent.setup()
    respondWith(() => cancelledPayment(3000, 0))
    const client = setup()
    await user.click((await screen.findAllByRole("button", { name: "Record refund" })).at(-1)!)
    expect(screen.getByLabelText("Amount *")).toHaveValue("3000")
    client.setQueryData(paymentQueryOptions("a1").queryKey, cancelledPayment(3000, 2000))
    expect(await screen.findByLabelText("Refund *")).toHaveValue("")
    expect(screen.getByRole("dialog")).toHaveTextContent(/Overpayment: .*1,000.* · Kept: .*2,000/)
    expect(post).not.toHaveBeenCalled()
  })

  it("refreshes the card when another organizer removes the fee before the first preview", async () => {
    const user = userEvent.setup()
    let data = cancelledPayment(3000, 2000)
    const missing = Object.assign(
      new HTTPError(
        new Response(null, { status: 409 }),
        new Request("https://example.test/"),
        {} as never,
      ),
      { code: "CANCELLATION_FEE_NOT_FOUND" },
    )
    get.mockImplementation((path: string) => ({
      json: () =>
        path.endsWith("/refund-preview") ? Promise.reject(missing) : Promise.resolve(data),
    }))
    setup()
    await screen.findByRole("button", { name: "Edit kept amount" })
    const refund = () =>
      within(card("12–18 Jul 2027")).getByRole("button", { name: "Record refund" })
    await user.click(refund())
    data = cancelledPayment(3000, 0)
    await user.type(screen.getByLabelText("Refund *"), "5")
    expect(await screen.findByText(/No kept amount remains.*close this dialog/)).toBeVisible()
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Record refund" })).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "Back" }))
    await screen.findByRole("button", { name: "Record kept amount" })
    await user.click(refund())
    expect(screen.getByLabelText("Amount *")).toHaveValue("3000")
    expect(screen.getByRole("dialog")).toHaveTextContent(/you can refund at most CZK 3,000/)
    expect(post).not.toHaveBeenCalled()
  })

  it("shows the overpayment and the variable symbol for an overpaid term", async () => {
    respondWith(() =>
      application(
        [{ ...first, paidCzk: 5400 }],
        [receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 5400 }])],
      ),
    )
    setup()
    const triangle = await screen.findByRole("button", { name: /^Overpayment: CZK\s500$/ })
    const card = triangle.closest<HTMLElement>("[data-slot=card]")!
    expect(triangle.parentElement!.previousSibling).toHaveTextContent("Paid")
    expect(screen.queryByText("Overpaid")).not.toBeInTheDocument()
    expect(within(card).getByText("Overpayment").nextSibling).toHaveTextContent("500")
    expect(within(card).getByText("Variable symbol")).toBeInTheDocument()
    // The overpaid term offers the refund, not a payment for the term; a further payment
    // can still be recorded as an overpayment from the actions under the cards.
    expect(within(card).getByRole("button", { name: "Record refund" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Record payment for the term" })).toBeNull()
    expect(screen.getByRole("button", { name: "Record payment" })).toBeInTheDocument()
    expect(screen.queryByText(/-CZK/)).not.toBeInTheDocument()
  })

  it("shows a load error and retry without exposing a payment form", async () => {
    get.mockReturnValue({ json: () => Promise.reject(new Error("Forbidden")) })
    setup()
    expect(await screen.findByText("Payment details could not be loaded")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Record payment/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument()
  })
})

describe("PaymentDetail refund of an overpayment (#399)", () => {
  it("opens the refund dialog on the overpaid term from its card button", async () => {
    respondWith(() =>
      application(
        [{ ...first, paidCzk: 5400 }],
        [receipt("p1", "2027-03-10T12:00:00Z", [{ termId: "t1", amountCzk: 5400 }])],
      ),
    )
    setup()
    const user = userEvent.setup()
    await user.click((await screen.findAllByRole("button", { name: "Record refund" }))[0]!)
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByRole("heading", { name: "Record refund" })).toBeInTheDocument()
    expect(within(dialog).getByRole("radio", { name: "Refund" })).toBeChecked()
    expect(within(dialog).getByRole("combobox", { name: "Term *" })).toHaveTextContent(/500/)
    expect(within(dialog).getByLabelText("Amount *")).toHaveValue("500")
  })

  it("keeps the refund of a kept amount open when the reload of the payments fails", async () => {
    const cancelled = () => {
      const data = application([{ ...first, status: "CANCELLED", paidCzk: 2000 }])
      data.terms[0] = {
        ...data.terms[0]!,
        refundableCzk: 0,
        retainedCzk: 2000,
        retainedOn: "2027-03-05",
      }
      return data
    }
    respondWith(cancelled)
    const client = setup()
    const user = userEvent.setup()
    const card = (await screen.findByText("Variable symbol")).closest<HTMLElement>(
      "[data-slot=card]",
    )!
    await user.click(within(card).getByRole("button", { name: "Record refund" }))

    get.mockReturnValue({ json: () => Promise.reject(new Error("offline")) })
    await client.invalidateQueries()

    // The error reaches the screen a tick later; wait for it to be sure it never does.
    await expect(
      screen.findByText("Payment details could not be loaded", {}, { timeout: 200 }),
    ).rejects.toThrow()
    expect(screen.getByRole("dialog")).toBeInTheDocument()
  })
})

it("renders the return to applications as a text link above the name, keyboard-accessible", async () => {
  respondWith(() => application([first]))
  setup()
  const link = await screen.findByRole("link", { name: "Back to applications" })
  expect(link).toHaveAttribute("href", "/organizer/events/e1/applications")
  expect(link).toHaveTextContent("Back to applications")
  expect(link).toHaveAttribute("data-slot", "back-link")
  await userEvent.tab()
  expect(link).toHaveFocus()
})
