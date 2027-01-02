import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { formatDateTime } from "@/lib/date"

import { ApplicationHistoryLog } from "@/features/event-overview/components/ApplicationHistoryLog"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get } }))

const entries = [
  {
    id: "payment-r2",
    kind: "PAYMENT",
    at: "2026-11-05T13:20:00Z",
    author: "Jakub Kafka",
    amountCzk: -500,
    isCorrection: false,
    isCancelled: false,
  },
  {
    id: "payment-r1",
    kind: "PAYMENT",
    at: "2026-11-04T09:00:00Z",
    author: "Jakub Kafka",
    amountCzk: 2000,
    isCorrection: false,
    isCancelled: true,
  },
  {
    id: "status-c1",
    kind: "STATUS_CHANGE",
    at: "2026-11-03T08:15:00Z",
    author: null,
    termName: "Letní týden",
    startsOn: "2027-07-12",
    endsOn: "2027-07-19",
    fromStatus: "TO_EVALUATE",
    toStatus: "CONFIRMED",
  },
  {
    id: "created",
    kind: "APPLICATION_CREATED",
    at: "2026-11-03T08:15:00Z",
    author: "jana@example.cz",
  },
] as const

/** The only page of a history, as the server answers. */
const page = (items: readonly object[]) => ({ total: items.length, items })

function setup() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ApplicationHistoryLog
        applicationId="a1"
        subtitle="Eva Nováková"
      />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("ApplicationHistoryLog", () => {
  it("shows an edit of the details as field: before → after, with its author (#515)", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve(
          page([
            {
              id: "edit-e1",
              kind: "EDIT",
              at: "2026-11-17T13:02:00Z",
              author: "Jana Svobodová",
              changes: [
                { field: "lastName", from: "Nowak", to: "Novák" },
                { field: "phone", from: null, to: "+420777123456" },
                { field: "birthDate", from: "2014-05-04", to: "2014-05-05" },
                { field: "individualAccommodation", from: "false", to: "true" },
                { field: "accommodationRequest" },
                { field: "pronouns", from: null, to: "they/them" },
              ],
            },
            entries[3],
          ]),
        ),
    })
    setup()

    const [edit] = within(await screen.findByRole("list")).getAllByRole("listitem")
    expect(edit).toHaveTextContent("Jana Svobodová")
    expect(edit).toHaveTextContent("Last name: Nowak → Novák")
    expect(edit).toHaveTextContent("Phone: — → +420777123456")
    expect(edit).toHaveTextContent("Date of birth: 4 May 2014 → 5 May 2014")
    expect(edit).toHaveTextContent("Individual accommodation: no → yes")
    // The note's values are not listed, only that it changed.
    expect(edit).toHaveTextContent("Accommodation note: changed")
    expect(edit).toHaveTextContent("Pronouns: — → they/them")
  })

  it("lists every change with its time, author and change", async () => {
    get.mockReturnValue({ json: () => Promise.resolve(page(entries)) })
    setup()

    const items = within(await screen.findByRole("list")).getAllByRole("listitem")
    expect(items).toHaveLength(4)
    expect(get).toHaveBeenCalledWith("organizer/applications/a1/history", {
      searchParams: { page: 1 },
      signal: expect.any(AbortSignal) as AbortSignal,
    })
    const columns = screen.getAllByRole("columnheader").map((cell) => cell.textContent)
    expect(columns).toEqual(["When", "What", "Who"])
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument()
    expect(items[0]).toHaveTextContent(/^Refund.* · Jakub Kafka$/)
    expect(items[1]).toHaveTextContent("Payment +CZK 2,000")
    expect(items[1]).toHaveTextContent("Later cancelled")
    expect(items[2]).toHaveTextContent(/^Letní týden: Awaiting evaluation → Confirmed.* · System$/)
    expect(items[3]).toHaveTextContent(/^Application created.* · jana@example\.cz$/)
  })

  it("distinguishes the cancellation author from the recorder and omits unknown authors", async () => {
    const at = "2026-11-06T09:00:00Z"
    get.mockReturnValue({
      json: () =>
        Promise.resolve(
          page([
            { id: "cancel-r1", kind: "PAYMENT_CANCELLED", at, author: "Eva Malá", amountCzk: 2000 },
            entries[1],
            { id: "cancel-r0", kind: "PAYMENT_CANCELLED", at, author: null, amountCzk: -500 },
          ]),
        ),
    })
    setup()

    const [cancel, record, legacy] = within(await screen.findByRole("list")).getAllByRole(
      "listitem",
    )
    expect(cancel).toHaveTextContent("Payment cancelled +CZK 2,000")
    expect(cancel).toHaveTextContent(`${formatDateTime(at)} · Eva Malá`)
    expect(record).toHaveTextContent(`${formatDateTime(entries[1].at)} · Jakub Kafka`)
    expect(legacy).toHaveTextContent(/^Refund cancelled.*500/)
    expect(legacy).toHaveTextContent(formatDateTime(at))
    expect(legacy).not.toHaveTextContent("System")
  })

  it("shows the organizer and time for manual creation and later status changes", async () => {
    const organizer = "Eva Malá"
    const createdAt = "2026-11-02T18:24:00Z"
    get.mockReturnValue({
      json: () =>
        Promise.resolve(
          page([
            { ...entries[2], author: organizer },
            { ...entries[3], at: createdAt, author: organizer, createdByOrganizer: true },
          ]),
        ),
    })
    setup()

    const [change, creation] = within(await screen.findByRole("list")).getAllByRole("listitem")
    expect(change).toHaveTextContent("Letní týden: Awaiting evaluation → Confirmed")
    expect(change).toHaveTextContent(`${formatDateTime(entries[2].at)} · ${organizer}`)
    expect(creation).toHaveTextContent("Added by organiser")
    expect(creation).toHaveTextContent(`${formatDateTime(createdAt)} · ${organizer}`)
  })

  it("shows only the time when the organizer who added the application is not known", async () => {
    const creation = { ...entries[3], author: null, createdByOrganizer: true }
    get.mockReturnValue({ json: () => Promise.resolve(page([creation])) })
    setup()

    const item = within(await screen.findByRole("list")).getByRole("listitem")
    expect(item).toHaveTextContent(`Added by organiser${formatDateTime(creation.at)}`)
    expect(item).not.toHaveTextContent("System")
    expect(screen.getAllByRole("cell").at(-1)).toHaveTextContent("—")
  })

  it("pages by twenty, counted from the newest entry of the first page", async () => {
    const all = Array.from({ length: 24 }, (_, index) => ({ ...entries[3], id: `e${index}` }))
    get.mockImplementation((_: string, { searchParams }: { searchParams: { page: number } }) => {
      const from = (searchParams.page - 1) * 20
      return { json: () => Promise.resolve({ total: 24, items: all.slice(from, from + 20) }) }
    })
    setup()
    expect(within(await screen.findByRole("list")).getAllByRole("listitem")).toHaveLength(20)
    expect(screen.getByText("1–20 / 24")).toBeVisible()

    await userEvent.setup().click(screen.getByRole("button", { name: "Page 2" }))

    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(4))
    expect(screen.getByText("21–24 / 24")).toBeVisible()
    expect(get).toHaveBeenLastCalledWith("organizer/applications/a1/history", {
      searchParams: { page: 2, upTo: "e0" },
      signal: expect.any(AbortSignal) as AbortSignal,
    })
  })

  it("shows an error with a retry when the history does not load", async () => {
    get.mockReturnValue({ json: () => Promise.reject(new Error("boom")) })
    setup()

    expect(await screen.findByText("Could not load the history of changes")).toBeInTheDocument()
    expect(screen.queryByText("Eva Nováková")).not.toBeInTheDocument()
    get.mockReturnValue({ json: () => Promise.resolve(page(entries)) })
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("list")).toBeVisible()
  })

  it("shows what the organizer wrote for the participant, with the term and who (D-191)", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve(
          page([
            {
              id: "edit-clear",
              kind: "LOGISTICS",
              at: "2026-11-26T11:00:00Z",
              author: "Eva Malá",
              field: "health",
              from: "NO_RESTRICTION",
              to: "UNSET",
            },
            {
              id: "edit-h",
              kind: "LOGISTICS",
              at: "2026-11-26T10:00:00Z",
              author: "Eva Malá",
              field: "health",
              from: null,
              to: "WRITTEN",
            },
            {
              id: "edit-t",
              kind: "LOGISTICS",
              at: "2026-11-26T09:00:00Z",
              author: "Eva Malá",
              field: "transport",
              termName: "Letní týden",
              startsOn: "2027-07-12",
              endsOn: "2027-07-19",
              from: null,
              to: "Autobus z Prahy",
            },
            {
              id: "edit-s",
              kind: "LOGISTICS",
              at: "2026-11-26T08:00:00Z",
              author: "Eva Malá",
              field: "stay",
              termName: "Letní týden",
              startsOn: "2027-07-12",
              endsOn: "2027-07-19",
              from: null,
              to: "|2027-07-18T16:00",
            },
            entries[3],
          ]),
        ),
    })
    setup()

    const [withdrawn, health, transport, stay] = within(
      await screen.findByRole("list"),
    ).getAllByRole("listitem")
    expect(withdrawn).toHaveTextContent("Health restriction: Not provided")
    expect(withdrawn).toHaveTextContent("Eva Malá")
    expect(withdrawn).not.toHaveTextContent("entered by the organiser")
    // Only that the note was written, never its text.
    expect(health).toHaveTextContent("Health restriction: entered by the organiser")
    expect(health).toHaveTextContent("Eva Malá")
    expect(transport).toHaveTextContent("Transport (Letní týden): — → Autobus z Prahy")
    expect(stay).toHaveTextContent("departure 18 Jul 2027 16:00")
    expect(stay).toHaveTextContent("arrival —")
  })
  it("lists what happened to the amount a cancelled term keeps, with the refund's effect", async () => {
    const term = { termName: "Šestý týden", startsOn: "2027-08-16", endsOn: "2027-08-22" }
    get.mockReturnValue({
      json: () =>
        Promise.resolve(
          page([
            {
              id: "fee-2",
              kind: "CANCELLATION_FEE",
              at: "2027-03-08T16:05:00Z",
              author: "Eva Malá",
              change: "REFUNDED",
              amountCzk: 500,
              balanceCzk: 1500,
              ...term,
            },
            {
              id: "fee-1",
              kind: "CANCELLATION_FEE",
              at: "2027-03-05T10:20:00Z",
              author: "Eva Malá",
              change: "WRITTEN",
              amountCzk: 2000,
              balanceCzk: 2000,
              ...term,
            },
            entries[3],
          ]),
        ),
    })
    setup()

    const [refunded, written] = within(await screen.findByRole("list")).getAllByRole("listitem")
    expect(refunded).toHaveTextContent(
      /Refund −CZK 500 · Šestý týden · Kept: CZK 2,000 → CZK 1,500/,
    )
    expect(written).toHaveTextContent(/Kept amount CZK 2,000 · Šestý týden/)
  })
})
