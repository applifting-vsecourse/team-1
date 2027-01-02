import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest"

import { eventKeys } from "@/lib/queryKeys"
import { EventOverview } from "@/routes/organizer/_app/events/$eventId/-EventOverview"

import { type Attention } from "@/features/event-overview/api/attention"

const occupancy = {
  eventId: "e1",
  terms: [
    {
      id: "t1",
      name: "Summer week",
      startsOn: "2027-07-01",
      endsOn: "2027-07-07",
      roomMode: "SHARED",
      roomCount: 2,
      capacity: 50,
      confirmed: 48,
      free: 2,
      waitlisted: 6,
      byGender: null,
    },
  ],
}

const proposal = (overrides: object = {}) => ({
  termId: "t1",
  termName: null,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  group: "MALE",
  freeBeds: 1,
  substitute: {
    applicationId: "a1",
    firstName: "Adam",
    lastName: "Dvořák",
    gender: "MALE",
    priceCzk: 4900,
  },
  ...overrides,
})

function renderOverview(
  attention: Attention,
  setup?: ReactNode,
  proposals: object[] = [],
  waitForOverview?: Promise<void>,
  isSetupIncomplete = false,
  modules?: object,
) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input instanceof Request ? input.url : input)
    const body = url.endsWith("/attention")
      ? attention
      : url.endsWith("/substitute-proposals")
        ? proposals
        : {
            ...occupancy,
            terms: [
              ...occupancy.terms,
              {
                ...occupancy.terms[0],
                id: "t2",
                name: "Autumn week",
                team: 4,
                free: -2,
                waitlisted: 0,
              },
            ],
          }
    if (url.endsWith("/attention") || url.endsWith("/occupancy")) await waitForOverview
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => (
      <EventOverview
        eventId="e1"
        setup={setup}
        isSetupIncomplete={isSetupIncomplete}
      />
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  if (modules) client.setQueryData(eventKeys.detail("e1"), { modules })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.restoreAllMocks())

describe("EventOverview", () => {
  it("shows only one shared loading indicator while both sections are pending", async () => {
    let resolve!: () => void
    const promise = new Promise<void>((ready) => {
      resolve = ready
    })
    renderOverview(
      {
        toEvaluateCount: 1,
        substituteCount: 0,
        debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
        changeRequestCount: 0,
        missingDocumentCount: 0,
        nearestDocumentDue: null,
        emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
        transportOverCapacity: { count: 0, termId: null },
      },
      undefined,
      [],
      promise,
    )

    expect(await screen.findAllByRole("status")).toHaveLength(1)
    resolve()
    expect(await screen.findByRole("link", { name: /Awaiting evaluation/ })).toBeVisible()
    expect(await screen.findByRole("heading", { name: "Occupancy by term" })).toBeVisible()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("links the missing documents card to the applications that still owe one", async () => {
    renderOverview(
      {
        toEvaluateCount: 0,
        substituteCount: 0,
        debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
        changeRequestCount: 0,
        missingDocumentCount: 4,
        nearestDocumentDue: "2027-06-15",
        emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
        transportOverCapacity: { count: 0, termId: null },
      },
      undefined,
      [],
      undefined,
      false,
      { documentsLogistics: true, payments: true },
    )
    const card = await screen.findByRole("link", { name: /Missing documents · 4/ })
    expect(card).toHaveTextContent("Nearest hand-in deadline")
    expect(card.getAttribute("href")).toContain("document=MISSING")
  })

  it("shows a card with a count per kind of work, each linking to the list filtered by it", async () => {
    renderOverview({
      toEvaluateCount: 12,
      substituteCount: 3,
      debt: { debtorCount: 6, overdueCount: 3, totalDebtCzk: 18400 },
      changeRequestCount: 2,
      missingDocumentCount: 0,
      nearestDocumentDue: null,
      emailDeliveryIssues: { failed: 3, uncertain: 1, returned: 2 },
      transportOverCapacity: { count: 0, termId: null },
    })
    const toEvaluate = await screen.findByRole("link", { name: /Awaiting evaluation: 12/ })
    expect(toEvaluate.getAttribute("href")).toContain("status=TO_EVALUATE")
    const substitutes = screen.getByRole("link", { name: /Substitutes to resolve: 3/ })
    expect(substitutes.getAttribute("href")).toContain("status=WAITLISTED")
    expect(substitutes.getAttribute("href")).toContain("waitlist=FREE_BED")
    const debt = screen.getByRole("link", { name: /Participants with a debt: 6/ })
    expect(debt).toHaveTextContent("Overdue: 3 · Total debt:")
    expect(debt).toHaveTextContent("18,400")
    expect(debt.getAttribute("href")).toContain("payment=DEBT")
    const requests = screen.getByRole("link", { name: /Requests awaiting approval: 2/ })
    expect(requests.getAttribute("href")).toContain("view=CHANGE_REQUESTS")
    const emails = screen.getByRole("link", { name: /Undelivered emails: 6/ })
    expect(emails).toHaveTextContent("Not sent: 3 · Unconfirmed: 1 · Returned: 2")
    expect(emails).toHaveAttribute("href", "/organizer/events/e1/email-delivery-issues")
    expect(await screen.findByText(/^Summer week · /)).toBeVisible()
    expect(screen.getByRole("link", { name: "View waitlist" })).toHaveAttribute(
      "href",
      expect.stringContaining("term=t1"),
    )
    expect(screen.getByRole("button", { name: "View waitlist" })).toBeDisabled()
    expect(screen.queryByRole("combobox", { name: "Event" })).not.toBeInTheDocument()
  })

  it("shows occupancy without links into locked application sections during setup", async () => {
    renderOverview(
      {
        toEvaluateCount: 0,
        substituteCount: 0,
        debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
        changeRequestCount: 0,
        missingDocumentCount: 0,
        nearestDocumentDue: null,
        emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
        transportOverCapacity: { count: 0, termId: null },
      },
      undefined,
      [],
      undefined,
      true,
    )

    expect(await screen.findByRole("heading", { name: "Occupancy by term" })).toBeVisible()
    // The team's beds count, as in Capacity: 48 confirmed + 4 of the team on 50 beds.
    expect(screen.getByText("52 / 50")).toBeVisible()
    expect(screen.getAllByRole("button", { name: /^Over capacity/ })).toHaveLength(1)
    expect(screen.getByRole("button", { name: "Over capacity: 2" })).toBeVisible()
    // The team must not paint its segment over the full red bar (D-358).
    const over = screen
      .getAllByRole("progressbar")
      .filter((bar) => bar.getAttribute("aria-valuetext") === "52 / 50")
    expect(over).toHaveLength(1)
    expect(over[0]!.className).not.toContain("linear-gradient")
    expect(screen.queryByText("-2")).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "View applications" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "View waitlist" })).not.toBeInTheDocument()
  })

  it("shows the buttons to applications and the waitlist as outlined actions (#753)", async () => {
    renderOverview({
      toEvaluateCount: 1,
      substituteCount: 0,
      debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
      changeRequestCount: 0,
      missingDocumentCount: 0,
      nearestDocumentDue: null,
      emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
      transportOverCapacity: { count: 0, termId: null },
    })
    const [applications] = await screen.findAllByRole("link", { name: "View applications" })
    expect(applications).toHaveAttribute("data-variant", "outline")
    expect(screen.getByRole("link", { name: "View waitlist" })).toHaveAttribute(
      "data-variant",
      "outline",
    )
    expect(screen.getByRole("button", { name: "View waitlist" })).toHaveAttribute(
      "data-variant",
      "outline",
    )
  })

  it("still shows the cards, with zero counts, when nothing needs attention", async () => {
    renderOverview({
      toEvaluateCount: 0,
      substituteCount: 0,
      debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
      changeRequestCount: 0,
      missingDocumentCount: 0,
      nearestDocumentDue: null,
      emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
      transportOverCapacity: { count: 0, termId: null },
    })
    expect(await screen.findByRole("link", { name: /Awaiting evaluation: 0/ })).toBeVisible()
    expect(screen.getByRole("link", { name: /Substitutes to resolve: 0/ })).toBeVisible()
    // The card fills its stretched link: nothing clickable below the outline.
    const link = screen.getByRole("link", { name: /Awaiting evaluation: 0/ })
    expect(link.firstElementChild).toHaveClass("h-full")
    expect(screen.getByRole("status")).toHaveTextContent("Everything is up to date")
    expect(screen.queryByRole("link", { name: /Transport over capacity/ })).not.toBeInTheDocument()
    expect(await screen.findByText(/^Summer week · /)).toBeVisible()
  })

  const overCapacity: Attention = {
    toEvaluateCount: 0,
    substituteCount: 0,
    debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
    changeRequestCount: 0,
    missingDocumentCount: 0,
    nearestDocumentDue: null,
    emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
    transportOverCapacity: { count: 2, termId: "t2" },
  }

  it("links the rides over capacity to the transport of the first such term", async () => {
    renderOverview(overCapacity)
    const card = await screen.findByRole("link", { name: /Transport over capacity: 2/ })
    expect(card).toHaveAttribute("href", "/organizer/events/e1/transport?term=t2")
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("drops a first load answered after midnight with yesterday's excess", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-07-18T21:59:30Z") })
    onTestFinished(() => void vi.useRealTimers())
    renderOverview(overCapacity)
    const fetchOverview = vi.mocked(globalThis.fetch)
    const respond = fetchOverview.getMockImplementation()!
    const { promise: midnight, resolve: answerStale } = Promise.withResolvers<void>()
    let attentionCalls = 0
    fetchOverview.mockImplementation(async (input, init) => {
      if (!(input instanceof Request) || !input.url.endsWith("/attention")) {
        return respond(input, init)
      }
      attentionCalls += 1
      if (attentionCalls === 1) {
        await midnight
        return respond(input, init)
      }
      return Response.json({ ...overCapacity, transportOverCapacity: { count: 1, termId: "t2" } })
    })
    await waitFor(() => expect(attentionCalls).toBe(1))

    vi.setSystemTime(new Date("2027-07-18T22:00:30Z"))
    fireEvent.focus(window)
    answerStale()

    expect(await screen.findByRole("link", { name: /Transport over capacity: 1/ })).toBeVisible()
    expect(attentionCalls).toBe(2)
  })

  it("takes yesterday's excess down at midnight before the new answer arrives", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-07-18T21:59:30Z") })
    onTestFinished(() => void vi.useRealTimers())
    renderOverview(overCapacity)
    expect(await screen.findByRole("link", { name: /Transport over capacity/ })).toBeVisible()
    const fetchOverview = vi.mocked(globalThis.fetch)
    const respond = fetchOverview.getMockImplementation()!
    const { promise: answering, resolve: answer } = Promise.withResolvers<void>()
    fetchOverview.mockImplementation(async (input, init) => {
      if (!(input instanceof Request) || !input.url.endsWith("/attention")) {
        return respond(input, init)
      }
      await answering
      return Response.json({ ...overCapacity, transportOverCapacity: { count: 0, termId: null } })
    })

    vi.setSystemTime(new Date("2027-07-18T22:00:30Z"))
    fireEvent.focus(window)

    await waitFor(() =>
      expect(
        screen.queryByRole("link", { name: /Transport over capacity/ }),
      ).not.toBeInTheDocument(),
    )
    answer()
    expect(await screen.findByRole("link", { name: /Awaiting evaluation/ })).toBeVisible()
    expect(screen.queryByRole("link", { name: /Transport over capacity/ })).not.toBeInTheDocument()
  })

  it("has no transport card when the event has the transport module off", async () => {
    renderOverview(overCapacity, undefined, [], undefined, false, {
      payments: true,
      documentsLogistics: false,
      economics: true,
    })
    await screen.findByRole("link", { name: /Awaiting evaluation/ })
    expect(screen.queryByRole("link", { name: /Transport over capacity/ })).not.toBeInTheDocument()
  })

  it("puts the setup steps the event still needs before the cards", async () => {
    renderOverview(
      {
        toEvaluateCount: 0,
        substituteCount: 0,
        debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
        changeRequestCount: 0,
        missingDocumentCount: 0,
        nearestDocumentDue: null,
        emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
        transportOverCapacity: { count: 0, termId: null },
      },
      <p>Setup steps</p>,
    )
    const cards = await screen.findByRole("link", { name: /Awaiting evaluation/ })
    const setup = screen.getByText("Setup steps")
    expect(setup.compareDocumentPosition(cards) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("shows a banner per term with the proposed substitute and the way to confirm (US-31)", async () => {
    renderOverview(
      {
        toEvaluateCount: 0,
        substituteCount: 1,
        debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
        changeRequestCount: 0,
        missingDocumentCount: 0,
        nearestDocumentDue: null,
        emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
        transportOverCapacity: { count: 0, termId: null },
      },
      undefined,
      [
        proposal(),
        proposal({
          group: "FEMALE",
          substitute: {
            applicationId: "a2",
            firstName: "Jana",
            lastName: "Nováková",
            gender: "FEMALE",
            priceCzk: 4900,
          },
        }),
      ],
    )
    const banner = await screen.findByRole("alert")
    expect(banner).toHaveTextContent("A bed was freed or added in the term 12–18 Jul 2027")
    expect(banner).toHaveTextContent(
      "Adam Dvořák is the first suitable substitute for the men's bed.",
    )
    expect(banner).toHaveTextContent(
      "Jana Nováková is the first suitable substitute for the women's bed.",
    )
    const link = screen.getByRole("link", { name: "Go to confirmation" })
    expect(link.getAttribute("href")).toContain("status=WAITLISTED")
    expect(link.getAttribute("href")).toContain("term=t1")
    expect(screen.getAllByRole("alert")).toHaveLength(1)
  })

  it("shows no banner without a proposal", async () => {
    renderOverview({
      toEvaluateCount: 0,
      substituteCount: 0,
      debt: { debtorCount: 0, overdueCount: 0, totalDebtCzk: 0 },
      changeRequestCount: 0,
      missingDocumentCount: 0,
      nearestDocumentDue: null,
      emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
      transportOverCapacity: { count: 0, termId: null },
    })
    await screen.findByRole("link", { name: /Awaiting evaluation/ })
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })
})
