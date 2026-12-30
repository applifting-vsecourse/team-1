import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import { ApplicationDetailPage } from "./-ApplicationDetailPage"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get },
}))

const STATUSES = ["CONFIRMED", "CONFIRMED", "WAITLISTED", "CANCELLED"] as const

const terms = (count: number) =>
  Array.from({ length: count }, (_, index) => {
    const status = STATUSES[index % STATUSES.length]
    return {
      termId: `t${index + 1}`,
      name: `Week ${index + 1}`,
      startsOn: new Date(Date.UTC(2027, 6, index * 7 + 1)).toISOString().slice(0, 10),
      endsOn: new Date(Date.UTC(2027, 6, index * 7 + 6)).toISOString().slice(0, 10),
      status,
      priceCzk: 1000,
    }
  })

const paymentOf = (count: number) => {
  const rows = terms(count).map((item, index) => ({
    termId: item.termId,
    termNumber: index + 1,
    name: item.name,
    variableSymbol: String(12000 + index + 1),
    status: item.status,
    priceCzk: item.priceCzk,
    startsOn: item.startsOn,
    endsOn: item.endsOn,
    dueCzk: item.status === "CONFIRMED" ? 1000 : 0,
    paidCzk: 0,
    owedCzk: item.status === "CONFIRMED" ? 1000 : 0,
    refundableCzk: 0,
    retainedCzk: 0,
    retainedOn: null,
    paymentStatus: item.status === "CONFIRMED" ? "UNPAID" : "NOTHING_DUE",
    paymentDueAt: null,
    paymentReminderSentAt: null,
    paymentReminderDeliveredAt: null,
    paymentReminderSentByName: null,
  }))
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
    pronouns: null,
    email: "eva.mala@example.cz",
    phone: null,
    isEditable: true,
    paymentReminderDisabledAt: null,
    paymentReminderDisabledByName: null,
    bankAccount: "123456789/0100",
    amountDueCzk: rows.reduce((sum, row) => sum + row.dueCzk, 0),
    amountPaidCzk: 0,
    amountOwedCzk: rows.reduce((sum, row) => sum + row.owedCzk, 0),
    payableCzk: rows.reduce((sum, row) => sum + row.owedCzk, 0),
    refundableTermId: null,
    terms: rows,
    payments: [],
  }
}

const termStatusesOf = (count: number) =>
  terms(count).map((item, index) => ({
    ...item,
    roomName: index === 0 ? "Juniper" : index === 4 ? "Willow" : null,
    owedCzk: item.status === "CONFIRMED" ? 1000 : 0,
    debtCzk: 0,
    confirmationExceedsCapacity: false,
    confirmationNextOccupied: 1,
    capacity: 10,
    occupied: 1,
    confirmationCapacity: 10,
    confirmationOccupied: 1,
    confirmationDueCzk: 1000,
    waitlistPosition: null,
    allowedStatuses: [],
    history: [],
    substituteRecords: [],
  }))

const meals = {
  applicationId: "a1",
  eventName: "Camp",
  firstName: "Adam",
  lastName: "Test",
  options: [],
  selectedOptionIds: [],
  allergies: null,
  specialRequest: null,
  noRestrictions: false,
  // The state of the row, which the page reads instead of the restrictions.
  state: "missing",
  editable: true,
}

const transportOf = (count: number) => ({
  participantName: "Adam Test",
  eventName: "Camp",
  terms: terms(count).map(({ name, ...term }, index) => ({
    ...term,
    termName: name,
    isEditable: true,
    paymentReminderDisabledAt: null,
    paymentReminderDisabledByName: null,
    selectedTransportId: ["bus", "own", null, "bus"][index] ?? null,
    options:
      index === 4
        ? []
        : [
            {
              id: "bus",
              kind: "SCHEDULED",
              name: `Term ${index + 1} bus`,
              departurePlace: "Prague",
              departureAt: null,
              instructions: null,
            },
            {
              id: "own",
              kind: "OWN",
              name: "",
              departurePlace: null,
              departureAt: null,
              instructions: null,
            },
          ],
  })),
})

function respond(count: number) {
  get.mockImplementation((path: string) => ({
    json: () =>
      Promise.resolve(
        path.endsWith("/payments")
          ? paymentOf(count)
          : path.endsWith("/terms")
            ? termStatusesOf(count)
            : path.endsWith("/history")
              ? []
              : path.endsWith("/transport")
                ? transportOf(count)
                : meals,
      ),
  }))
}

function setup(returnSearch: ApplicationReturnSearch = {}) {
  const root = createRootRoute({
    component: () => (
      <ApplicationDetailPage
        eventId="e1"
        applicationId="a1"
        {...returnSearch}
      />
    ),
  })
  const route = createRoute({ getParentRoute: () => root, path: "/" })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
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

describe("organizer application detail (one page in sections)", () => {
  it("shows Terms, Payments, Logistics and Participant details in that order", async () => {
    respond(3)
    setup()

    await screen.findByRole("region", { name: "Payments" })
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent)
      .filter((name) =>
        ["Terms", "Payments", "Logistics", "Participant details"].includes(name ?? ""),
      )
    expect(headings).toEqual(["Terms", "Payments", "Logistics", "Participant details"])
  })

  it("links to every section from „On this page“", async () => {
    respond(3)
    setup()

    const nav = await screen.findByRole("navigation", { name: "On this page" })
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["#terms", "#payments", "#logistics", "#participant"])
  })

  it("links back to the transport overview when there is no trip ID", async () => {
    respond(1)
    setup({ from: "transport" })

    expect(await screen.findByRole("link", { name: "Back to transport" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/transport",
    )
  })

  it("passes the transport participants list context to every organizer subpage", async () => {
    respond(3)
    const returnSearch = {
      from: "transport",
      transportId: "ride-1",
      listSearch: "?q=Adam+Test&page=3",
    } as const
    setup(returnSearch)

    const logistics = within(await screen.findByRole("region", { name: "Logistics" }))
    for (const [label, path] of [
      ["Participant’s transport", "transport"],
      ["Roommate wishes and stay", "arrangements"],
      ["Health restriction", "health"],
    ]) {
      const link = logistics.getByRole<HTMLAnchorElement>("link", { name: label })
      const url = new URL(link.href)
      expect(url.pathname).toBe("/organizer/events/e1/applications/a1/" + path)
      expect(Object.fromEntries(url.searchParams)).toEqual(returnSearch)
    }
  })

  it("makes recording a payment the main action and shows the debt in the summary", async () => {
    respond(3)
    setup()

    const [main] = await screen.findAllByRole("button", { name: "Record payment" })
    expect(main).toBeVisible()
    expect(screen.getAllByText(/Debt: /)[0]).toBeVisible()
  })

  it("offers no main action without a confirmed term", async () => {
    get.mockImplementation((path: string) => ({
      json: () =>
        Promise.resolve(
          path.endsWith("/payments")
            ? {
                ...paymentOf(3),
                terms: paymentOf(3).terms.map((row) => ({ ...row, status: "WAITLISTED" })),
              }
            : path.endsWith("/terms")
              ? termStatusesOf(3)
              : path.endsWith("/history")
                ? []
                : meals,
        ),
    }))
    setup()

    await screen.findByRole("region", { name: "Payments" })
    expect(screen.queryByRole("button", { name: "Record payment" })).not.toBeInTheDocument()
  })

  it("keeps a term to one row each for any number of terms", async () => {
    respond(4)
    setup()

    const terms = await screen.findByRole("region", { name: "Terms" })
    expect(within(terms).getAllByRole("heading", { level: 3 })).toHaveLength(4)
  })

  it("shows each term’s room and selected transport and keeps the participant edit actions", async () => {
    respond(5)
    setup()

    const logistics = within(await screen.findByRole("region", { name: "Logistics" }))
    const first = logistics.getByRole("heading", { name: /Week 1/ }).parentElement!
    const second = logistics.getByRole("heading", { name: /Week 2/ }).parentElement!
    const third = logistics.getByRole("heading", { name: /Week 3/ }).parentElement!
    expect(first).toHaveTextContent("Juniper")
    expect(first).toHaveTextContent("Term 1 bus")
    expect(second).toHaveTextContent("No room assigned")
    expect(second).toHaveTextContent("Own transport")
    expect(third).toHaveTextContent("No transport selected")
    expect(logistics.queryByRole("heading", { name: /Week 4/ })).not.toBeInTheDocument()
    expect(logistics.queryByText("Term 4 bus")).not.toBeInTheDocument()
    const withoutTransport = logistics.getByRole("heading", { name: /Week 5/ }).parentElement!
    expect(withoutTransport).toHaveTextContent("Willow")
    expect(withoutTransport).not.toHaveTextContent("Transport")
    expect(logistics.queryByRole("link", { name: "Accommodation" })).not.toBeInTheDocument()
    expect(logistics.queryByRole("link", { name: "Transport" })).not.toBeInTheDocument()
    expect(logistics.getByRole("button", { name: "Edit meals for Adam Test" })).toBeVisible()
  })
})
