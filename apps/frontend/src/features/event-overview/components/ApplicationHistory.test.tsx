import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { formatDateTime } from "@/lib/date"

import { applicationHistoryQueryOptions } from "@/features/event-overview/api/applicationHistory"
import { ApplicationHistory } from "@/features/event-overview/components/ApplicationHistory"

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

function ApplicationHistoryUnderTest() {
  const query = useQuery(applicationHistoryQueryOptions("a1"))
  return <ApplicationHistory query={query} />
}

function setup() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ApplicationHistoryUnderTest />
    </QueryClientProvider>,
  )
}

/** The history is a row that stays closed until it is clicked. */
async function openedList() {
  await userEvent.setup().click(await screen.findByRole("button", { name: /History of changes/ }))
  return screen.findByRole("list")
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("ApplicationHistory", () => {
  it("shows an edit of the details as field: before → after, with its author (#515)", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve([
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
    })
    setup()

    const [edit] = within(await openedList()).getAllByRole("listitem")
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
    get.mockReturnValue({ json: () => Promise.resolve(entries) })
    setup()

    const items = within(await openedList()).getAllByRole("listitem")
    expect(items).toHaveLength(4)
    expect(get).toHaveBeenCalledWith("organizer/applications/a1/history")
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
        Promise.resolve([
          { id: "cancel-r1", kind: "PAYMENT_CANCELLED", at, author: "Eva Malá", amountCzk: 2000 },
          entries[1],
          { id: "cancel-r0", kind: "PAYMENT_CANCELLED", at, author: null, amountCzk: -500 },
        ]),
    })
    setup()

    const [cancel, record, legacy] = within(await openedList()).getAllByRole("listitem")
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
        Promise.resolve([
          { ...entries[2], author: organizer },
          { ...entries[3], at: createdAt, author: organizer, createdByOrganizer: true },
        ]),
    })
    setup()

    const [change, creation] = within(await openedList()).getAllByRole("listitem")
    expect(change).toHaveTextContent("Letní týden: Awaiting evaluation → Confirmed")
    expect(change).toHaveTextContent(`${formatDateTime(entries[2].at)} · ${organizer}`)
    expect(creation).toHaveTextContent("Added by organiser")
    expect(creation).toHaveTextContent(`${formatDateTime(createdAt)} · ${organizer}`)
  })

  it("shows an error with a retry when the history does not load", async () => {
    get.mockReturnValue({ json: () => Promise.reject(new Error("boom")) })
    setup()

    expect(await screen.findByText("Could not load the history of changes")).toBeInTheDocument()
  })

  it("shows what the organizer wrote for the participant, with the term and who (D-191)", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve([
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
    })
    setup()

    const [withdrawn, health, transport, stay] = within(await openedList()).getAllByRole("listitem")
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
        Promise.resolve([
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
    })
    setup()

    const [refunded, written] = within(await openedList()).getAllByRole("listitem")
    expect(refunded).toHaveTextContent(
      /Refund −CZK 500 · Šestý týden · Kept: CZK 2,000 → CZK 1,500/,
    )
    expect(written).toHaveTextContent(/Kept amount CZK 2,000 · Šestý týden/)
  })
})
